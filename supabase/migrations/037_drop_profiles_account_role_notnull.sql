-- ============================================================
-- 037_drop_profiles_account_role_notnull.sql
--
-- Same issue as 036: the remote DB has account_role as NOT NULL,
-- but the SaaS trigger inserts NULL. Must be nullable for
-- users without an account (account_role = NULL).
-- ============================================================

ALTER TABLE profiles
  ALTER COLUMN account_role DROP NOT NULL;
