-- ============================================================
-- 046_upgrade_requests.sql
--
-- Creates the upgrade_requests table so customers can request
-- plan changes and superadmins can review + approve them.
-- ============================================================

CREATE TABLE IF NOT EXISTS upgrade_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  current_plan TEXT NOT NULL,
  requested_plan TEXT NOT NULL,
  billing_period TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_period IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_upgrade_requests_status
  ON upgrade_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_upgrade_requests_account
  ON upgrade_requests(account_id);

ALTER TABLE upgrade_requests ENABLE ROW LEVEL SECURITY;

-- Accounts can view their own upgrade requests
DROP POLICY IF EXISTS upgrade_requests_account_select ON upgrade_requests;
CREATE POLICY upgrade_requests_account_select ON upgrade_requests FOR SELECT
  USING (is_account_member(account_id));

-- Superadmins can do anything
DROP POLICY IF EXISTS upgrade_requests_superadmin_all ON upgrade_requests;
CREATE POLICY upgrade_requests_superadmin_all ON upgrade_requests
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.uid() AND is_superadmin = TRUE)
  );
