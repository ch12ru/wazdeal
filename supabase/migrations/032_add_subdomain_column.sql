-- ============================================================
-- 032_add_subdomain_column.sql
--
-- Adds the `subdomain` column to accounts table that was referenced
-- by migration 031's create_new_account_for_user RPC but never created
-- in the ALTER TABLE statement. Also adds a unique index for fast
-- availability lookups.
-- ============================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS subdomain TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS accounts_subdomain_key
  ON accounts(subdomain)
  WHERE subdomain IS NOT NULL;
