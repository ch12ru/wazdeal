-- ============================================================
-- 048_add_grace_period.sql
--
-- Adds grace period tracking. When a paid plan period ends,
-- we give a grace period before suspending the account.
-- ============================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS grace_period_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

-- Set grace period for active accounts (7 days after period ends)
UPDATE accounts
  SET grace_period_ends_at = period_ends_at + INTERVAL '7 days'
  WHERE subscription_status = 'active'
    AND period_ends_at IS NOT NULL
    AND grace_period_ends_at IS NULL;
