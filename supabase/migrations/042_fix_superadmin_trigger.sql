-- ============================================================
-- 042_fix_superadmin_trigger.sql
--
-- Re-applies the handle_new_user trigger with the is_superadmin
-- promotion logic. Migration 041 added the column + first-user
-- promotion in a DO block, but the trigger itself was not updated
-- in the same transaction on some Supabase deployments where
-- migration 041 was partially applied.
-- ============================================================

-- Ensure the column exists (idempotent)
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_superadmin BOOLEAN NOT NULL DEFAULT FALSE;

-- Re-create the trigger so new signups promote the first user
-- Drop trigger FIRST (before the function) to avoid dependency errors
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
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

  IF v_email IS NULL OR v_email = '' THEN
    v_email := COALESCE(NEW.raw_user_meta_data->>'email', '');
  END IF;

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
    NULL,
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

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Also promote the existing first user if no superadmin exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE is_superadmin = TRUE) THEN
    UPDATE profiles
    SET is_superadmin = TRUE
    WHERE user_id = (
      SELECT user_id FROM profiles
      ORDER BY created_at ASC
      LIMIT 1
    );
  END IF;
END $$;
