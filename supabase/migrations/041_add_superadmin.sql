-- ============================================================
-- 041_add_superadmin.sql
--
-- Adds a platform-level superadmin role. Superadmins can log into
-- the /superadmin panel to view and manage ALL accounts, plans,
-- and subscription status — independent of any single account.
--
-- The `is_superadmin` boolean lives on `profiles` so it's visible
-- to both the middleware (via supabaseAdmin) and to client code
-- (via the auth context) without a separate lookup.
-- ============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_superadmin BOOLEAN NOT NULL DEFAULT FALSE;

-- Index to quickly find superadmins
CREATE INDEX IF NOT EXISTS idx_profiles_is_superadmin
  ON profiles(user_id)
  WHERE is_superadmin = TRUE;

-- Helper RPC: check whether a given user is a superadmin.
-- SECURITY DEFINER so regular authenticated users can call it
-- to test their own privileges without a service key.
CREATE OR REPLACE FUNCTION public.is_superadmin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = p_user_id AND is_superadmin = TRUE
  );
$$;

ALTER FUNCTION public.is_superadmin(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.is_superadmin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_superadmin(UUID) TO authenticated;

-- Modify handle_new_user trigger: the FIRST profile created becomes
-- a superadmin automatically. Subsequent users are regular (non-superadmin).
-- This makes local dev and first-deploy simple — no manual SQL needed.
DROP FUNCTION IF EXISTS public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
BEGIN
  v_email := NEW.email;

  -- If email is null/empty, pull from user metadata
  IF v_email IS NULL OR v_email = '' THEN
    v_email := COALESCE(NEW.raw_user_meta_data->>'email', '');
  END IF;

  -- Promote to superadmin only if no superadmin exists yet
  INSERT INTO public.profiles (
    user_id, full_name, email, avatar_url, role,
    account_id, account_role, beta_features, is_superadmin
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    v_email,
    NULL,
    'user',
    NULL,   -- no account yet — user must onboard
    NULL,
    ARRAY[]::TEXT[],
    NOT EXISTS (SELECT 1 FROM profiles WHERE is_superadmin = TRUE)
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
