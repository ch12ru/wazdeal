-- ============================================================
-- 031_saas_model.sql — Convert from self-host template to SaaS
--
-- Changes the signup model so new users do NOT automatically get
-- a personal account (the old self-host pattern). Instead, new users
-- create a profile with no account, then complete an onboarding flow
-- that creates their account with a 14-day trial.
--
-- Also adds the minimal billing/pricing columns needed for a SaaS:
--   - subscription_status: 'trial' | 'active' | 'canceled'
--   - trial_ends_at: when the trial expires
--   - plan: pricing tier identifier (for feature gating)
--   - plans table: pricing tier definitions
--   - account_usage table: rolling monthly counters for metered features
--
-- Idempotent — safe to run multiple times.
-- ============================================================

-- ============================================================
-- PLANS TABLE (pricing tiers)
-- ============================================================
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,              -- 'free', 'starter', 'pro', 'business'
  name TEXT NOT NULL,
  description TEXT,
  max_agents INTEGER,               -- NULL = unlimited
  max_contacts INTEGER,             -- NULL = unlimited
  max_messages_per_month BIGINT,    -- NULL = unlimited
  max_automation_runs_per_month BIGINT,
  max_ai_drafts_per_month BIGINT,
  max_broadcast_recipients INTEGER,
  ai_enabled BOOLEAN NOT NULL DEFAULT false,
  automations_enabled BOOLEAN NOT NULL DEFAULT false,
  flows_enabled BOOLEAN NOT NULL DEFAULT true,
  custom_domain BOOLEAN NOT NULL DEFAULT false,
  stripe_price_id TEXT,             -- NULL for free tier
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO plans (
  id, name, description, max_agents, max_contacts,
  max_messages_per_month, max_automation_runs_per_month,
  max_ai_drafts_per_month, max_broadcast_recipients,
  ai_enabled, automations_enabled, stripe_price_id
) VALUES
  ('free', 'Free', '1 agent, 500 contacts', 1, 500, 1000, 50, 10, 100, false, false, NULL),
  ('starter', 'Starter', '5 agents, 5k contacts', 5, 5000, 10000, 500, 50, 1000, true, true, NULL),
  ('pro', 'Pro', '20 agents, 50k contacts', 20, 50000, 100000, 5000, NULL, 10000, true, true, NULL),
  ('business', 'Business', 'Unlimited agents, contacts, features', NULL, NULL, NULL, NULL, NULL, NULL, true, true, NULL)
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name,
      description = EXCLUDED.description,
      max_agents = EXCLUDED.max_agents,
      max_contacts = EXCLUDED.max_contacts,
      max_messages_per_month = EXCLUDED.max_messages_per_month,
      max_automation_runs_per_month = EXCLUDED.max_automation_runs_per_month,
      max_ai_drafts_per_month = EXCLUDED.max_ai_drafts_per_month,
      max_broadcast_recipients = EXCLUDED.max_broadcast_recipients,
      ai_enabled = EXCLUDED.ai_enabled,
      automations_enabled = EXCLUDED.automations_enabled;

-- ============================================================
-- ACCOUNT USAGE (metered counters)
-- ============================================================
CREATE TABLE IF NOT EXISTS account_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  period DATE NOT NULL,                    -- first day of the billing month
  messages_sent BIGINT NOT NULL DEFAULT 0,
  messages_received BIGINT NOT NULL DEFAULT 0,
  automation_runs BIGINT NOT NULL DEFAULT 0,
  ai_drafts BIGINT NOT NULL DEFAULT 0,
  broadcast_sends BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_account_usage_account_period
  ON account_usage(account_id, period);
CREATE INDEX IF NOT EXISTS idx_account_usage_account
  ON account_usage(account_id);

ALTER TABLE account_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_usage_select ON account_usage;
CREATE POLICY account_usage_select ON account_usage FOR SELECT
  USING (is_account_member(account_id));

DROP TRIGGER IF EXISTS set_updated_at ON account_usage;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON account_usage
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- BILLING COLUMNS ON accounts
-- ============================================================
ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'active'
    CHECK (subscription_status IN ('trial', 'active', 'canceled')),
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTTZ,
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'starter'
    CHECK (plan IN ('free', 'starter', 'pro', 'business')),
  ADD COLUMN IF NOT EXISTS subdomain TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS accounts_subdomain_key
  ON accounts(subdomain)
  WHERE subdomain IS NOT NULL;

-- Backfill: existing accounts (pre-existing before this migration)
-- are 'active' with no trial. New accounts via the RPC below get 'trial'.
UPDATE accounts
  SET subscription_status = 'active',
      trial_ends_at = NULL
WHERE subscription_status = 'trial' AND trial_ends_at IS NULL;

-- ============================================================
-- MODIFY handle_new_user — no longer creates a personal account
--
-- Before: new auth.users → personal account + profile linked.
-- After:  new auth.users → profile only (account_id = NULL).
--         The user must complete /onboarding to get an account.
--
-- Existing users with accounts are untouched — their account_id
-- in profiles survives, so they keep working.
-- ============================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create a profile with NO account_id. The user completes onboarding
  -- to create their account. The profile is needed so the user can exist
  -- in the app's user model (RLS reads auth.uid() → profiles).
  INSERT INTO public.profiles (user_id, full_name, email, account_id, account_role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    NULL,  -- no account yet — user must onboard
    NULL
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_new_user() OWNER TO postgres;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- RPC: create_new_account_for_user
--
-- Called from the /onboarding flow. Creates an account + trial
-- subscription and links the calling user's profile as owner.
-- SECURITY DEFINER so the authenticated-but-no-account user can
-- write through RLS (they have no account_id to match a policy against).
-- Self-checks authority via auth.uid().
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_new_account_for_user(
  p_user_id UUID,
  p_account_name TEXT,
  p_subdomain TEXT
) RETURNS TABLE(
  account_id UUID,
  subdomain TEXT,
  trial_ends_at TIMESTAMPTZ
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
  SELECT v_account_id, v_normalized_subdomain, (NOW() + INTERVAL '14 days')::TIMESTAMPTZ;
END;
$$;

ALTER FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_new_account_for_user(UUID, TEXT, TEXT) TO authenticated;

-- ============================================================
-- RPC: increment_account_usage
--
-- Atomically increments a usage counter for the current month.
-- Creates the row on first call; adds to existing count on subsequent
-- calls. SECURITY DEFINER so server-side paths (webhook, automation
-- engine, AI) can increment without an auth.uid() session.
-- ============================================================
CREATE OR REPLACE FUNCTION public.increment_account_usage(
  p_account_id UUID,
  p_column TEXT,
  p_amount INTEGER DEFAULT 1
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_column NOT IN ('messages_sent', 'messages_received', 'automation_runs', 'ai_drafts', 'broadcast_sends') THEN
    RAISE EXCEPTION 'Invalid usage column: %', p_column USING ERRCODE = '22023';
  END IF;

  -- Dynamic SQL required because p_column is a variable, not a literal.
  -- Safe: p_column is validated against the whitelist above.
  EXECUTE format($sql$
    INSERT INTO account_usage (account_id, period, %I, created_at, updated_at)
    VALUES ($1, date_trunc('month', NOW())::DATE, $2, NOW(), NOW())
    ON CONFLICT (account_id, period)
    DO UPDATE SET %I = account_usage.%I + $2,
                   updated_at = NOW()
  $sql$, p_column, p_amount, p_column, p_column)
  USING p_account_id, p_amount;
END;
$$;

ALTER FUNCTION public.increment_account_usage(UUID, TEXT, INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.increment_account_usage(UUID, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_account_usage(UUID, TEXT, INTEGER) TO service_role, authenticated;
