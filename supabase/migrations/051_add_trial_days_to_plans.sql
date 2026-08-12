-- ============================================================
-- 051_add_trial_days_to_plans.sql
--
-- Replaces the hardcoded 14-day trial in create_new_account_for_user
-- with a per-plan `trial_days` column. When `trial_days` is NULL, new
-- accounts on that plan start as 'active' with no trial. When set to
-- an integer, they get a 'trial' subscription that expires after
-- that many days.
--
-- DEFAULT (NULL for all plans) means: no free trial by default.
-- A superadmin can enable it per-plan via the plans UI.
-- ============================================================

-- Add the column (NULL = no trial for this plan)
ALTER TABLE plans
  ADD COLUMN IF NOT EXISTS trial_days INTEGER;

-- Ensure no plan has a trial by default — the old function hardcoded
-- 14 days, but new accounts will respect the plan column instead.
UPDATE plans SET trial_days = NULL;

-- ============================================================
-- Rewrite create_new_account_for_user to respect trial_days.
-- The function signature and return shape stay the same so the
-- existing /onboarding API route keeps working unchanged.
-- ============================================================
DROP FUNCTION IF EXISTS public.create_new_account_for_user(UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_new_account_for_user(
  p_user_id UUID,
  p_account_name TEXT,
  p_subdomain TEXT
) RETURNS TABLE(
  out_account_id UUID,
  out_subdomain TEXT,
  out_trial_ends_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_id UUID;
  v_normalized_subdomain TEXT;
  v_account_name TEXT;
  v_trial_days INTEGER;
  v_trial_ends_at TIMESTAMPTZ;
  v_subscription_status TEXT;
  v_period_starts_at TIMESTAMPTZ;
  v_period_ends_at TIMESTAMPTZ;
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

  -- Look up the trial_days for the starter plan. NULL → no trial.
  SELECT trial_days INTO v_trial_days FROM plans WHERE id = 'starter';

  -- Build the subscription fields based on trial_days.
  IF v_trial_days IS NOT NULL AND v_trial_days > 0 THEN
    v_subscription_status := 'trial';
    v_trial_ends_at := NOW() + (v_trial_days || ' days')::INTERVAL;
    v_period_starts_at := NULL;
    v_period_ends_at := NULL;
  ELSE
    v_subscription_status := 'active';
    v_trial_ends_at := NULL;
    -- Active accounts get a 30-day period straight away so the
    -- middleware's expiry checks have something to compare against.
    v_period_starts_at := NOW();
    v_period_ends_at := NOW() + INTERVAL '30 days';
  END IF;

  -- Create the account, respecting the plan's trial_days.
  INSERT INTO accounts (
    name,
    owner_user_id,
    subscription_status,
    plan,
    subdomain,
    trial_ends_at,
    period_starts_at,
    period_ends_at,
    default_currency
  ) VALUES (
    v_account_name,
    p_user_id,
    v_subscription_status,
    'starter',
    v_normalized_subdomain,
    v_trial_ends_at,
    v_period_starts_at,
    v_period_ends_at,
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
         v_trial_ends_at AS out_trial_ends_at;
END;
$$;

ALTER FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) TO authenticated;
