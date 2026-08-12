-- ============================================================
-- 038_fix_create_account_function.sql
--
-- Fixes "column reference account_id is ambiguous" error in
-- create_new_account_for_user. The function's RETURN TABLE column
-- "account_id" conflicts with the "profiles.account_id" table column
-- in the UPDATE ... WHERE clause. Renaming the return column resolves
-- the ambiguity.
-- ============================================================

DROP FUNCTION IF EXISTS public.create_new_account_for_user(UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_new_account_for_user(
  p_user_id UUID,
  p_account_name TEXT,
  p_subdomain TEXT
) RETURNS TABLE(
  out_account_id UUID,
  out_subdomain TEXT,
  out_trial_ends_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_id UUID;
  v_normalized_subdomain TEXT;
  v_account_name TEXT;
BEGIN
  -- Only the authenticated user can call this for themselves.
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  IF auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'You can only create an account for yourself' USING ERRCODE = '42501';
  END IF;

  -- Must not already have an account.
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = p_user_id AND account_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'You already belong to an account' USING ERRCODE = '22023';
  END IF;

  -- Validate + normalize subdomain
  v_normalized_subdomain := LOWER(TRIM(p_subdomain));

  IF LENGTH(v_normalized_subdomain) < 3 OR LENGTH(v_normalized_subdomain) > 30 THEN
    RAISE EXCEPTION 'Subdomain must be 3–30 characters' USING ERRCODE = '22023';
  END IF;

  IF v_normalized_subdomain !~ '^[a-z0-9][a-z0-9-]*[a-z0-9]$' THEN
    RAISE EXCEPTION 'Subdomain must start/end with a letter or number, and contain only lowercase letters, numbers, and hyphens'
    USING ERRCODE = '22023';
  END IF;

  -- Check availability
  IF EXISTS (SELECT 1 FROM accounts WHERE subdomain = v_normalized_subdomain) THEN
    RAISE EXCEPTION '"%s" is not available — pick another subdomain', v_normalized_subdomain
    USING ERRCODE = '22023';
  END IF;

  -- Validate account name
  v_account_name := TRIM(p_account_name);
  IF LENGTH(v_account_name) = 0 OR LENGTH(v_account_name) > 80 THEN
    RAISE EXCEPTION 'Account name must be 1–80 characters' USING ERRCODE = '22023';
  END IF;

  -- Create the account with a 14-day trial
  INSERT INTO accounts (
    name,
    owner_user_id,
    subscription_status,
    plan,
    subdomain,
    trial_ends_at,
    default_currency
  ) VALUES (
    v_account_name,
    p_user_id,
    'trial',
    'starter',
    v_normalized_subdomain,
    NOW() + INTERVAL '14 days',
    'USD'
  ) RETURNING id INTO v_account_id;

  -- Link the profile as owner
  UPDATE profiles
  SET account_id = v_account_id,
      account_role = 'owner'
  WHERE user_id = p_user_id AND account_id IS NULL;

  RETURN QUERY
  SELECT v_account_id AS out_account_id,
         v_normalized_subdomain AS out_subdomain,
         (NOW() + INTERVAL '14 days')::TIMESTAMP WITH TIME ZONE AS out_trial_ends_at;
END;
$$;

ALTER FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) TO authenticated;
