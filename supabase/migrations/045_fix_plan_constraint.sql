-- ============================================================
-- 045_fix_plan_constraint.sql
--
-- Fixes the CHECK constraint on accounts.plan to accept the
-- new plan IDs (starter, professional, business).
-- ============================================================

-- Drop the old constraint
ALTER TABLE accounts
  DROP CONSTRAINT IF EXISTS accounts_plan_check;

-- Add the new constraint with correct plan IDs
ALTER TABLE accounts
  ADD CONSTRAINT accounts_plan_check
  CHECK (plan IN ('starter', 'professional', 'business'));

-- Update any accounts still on old plan IDs
UPDATE accounts SET plan = 'starter' WHERE plan IN ('free', 'pro');
