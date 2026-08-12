-- ============================================================
-- 033_reset_database_data.sql
--
-- Complete data wipe: truncates ALL tables (auth.users + public)
-- and re-seeds the plans table. Schema (tables, columns, policies,
-- triggers, indexes) is preserved.
--
-- Safe to run in production only on a dev/test database.
-- ============================================================

-- Disable triggers during truncation (avoids FK cascade surprises)
SET session_replication_role = 'replica';

-- Truncate all auth data
TRUNCATE TABLE auth.users CASCADE;

-- Truncate all public data
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('TRUNCATE TABLE %I CASCADE', r.tablename);
  END LOOP;
END $$;

-- Re-enable triggers
SET session_replication_role = DEFAULT;

-- Re-seed the plans table (required by create_new_account_for_user RPC)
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
