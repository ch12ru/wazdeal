-- ============================================================
-- 050_add_suspension.sql
--
-- Adds suspension tracking. When a customer's plan expires
-- and grace period is over, the account is suspended.
-- Agents cannot log in but data is preserved.
-- ============================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT;

-- Add index for quick lookups
CREATE INDEX IF NOT EXISTS idx_accounts_suspended
  ON accounts(suspended_at)
  WHERE suspended_at IS NOT NULL;
