-- ============================================================
-- 047_add_billing_dates.sql
--
-- Adds billing date tracking to accounts. For manual billing,
-- we track when the current period started and when it ends
-- (30 days from period start).
-- ============================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS period_starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS period_ends_at TIMESTAMPTZ;

-- For existing trial accounts, set period_starts_at to created_at
-- and period_ends_at to trial_ends_at
UPDATE accounts
  SET period_starts_at = created_at,
      period_ends_at = trial_ends_at
  WHERE subscription_status = 'trial' AND period_starts_at IS NULL;

-- For existing active accounts, set period_starts_at to updated_at
-- and period_ends_at to 30 days from that
UPDATE accounts
  SET period_starts_at = updated_at,
      period_ends_at = updated_at + INTERVAL '30 days'
  WHERE subscription_status = 'active' AND period_starts_at IS NULL;
