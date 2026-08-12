-- ============================================================
-- 036_drop_profiles_account_id_notnull.sql
--
-- The handle_new_user trigger inserts NULL into profiles.account_id
-- for new users (no account until onboarding). The column MUST be
-- nullable for the SaaS onboarding flow to work.
-- ============================================================

ALTER TABLE profiles
  ALTER COLUMN account_id DROP NOT NULL;
