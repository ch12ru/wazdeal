-- ============================================================
-- 034_reseed_plans.sql
--
-- Re-seeds the plans table after 033 truncated all data.
-- ============================================================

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
      max_contacts = EXCLUDED.max_contacts;
