-- ============================================================
-- 044_update_plans_3_tier.sql
--
-- Updates the plans table to 3 competitive tiers with pricing
-- and feature gates for the BYOK WhatsApp CRM model.
--
-- Starter:  $49/mo  - 3 agents, core features
-- Pro:      $99/mo  - 10 agents, AI features
-- Business: $199/mo - unlimited, API + custom domain
-- ============================================================

-- Add pricing columns if they don't exist
ALTER TABLE plans
  ADD COLUMN IF NOT EXISTS price_monthly INTEGER,
  ADD COLUMN IF NOT EXISTS price_yearly INTEGER,
  ADD COLUMN IF NOT EXISTS agents INTEGER,
  ADD COLUMN IF NOT EXISTS broadcasts_per_month INTEGER,
  ADD COLUMN IF NOT EXISTS ai_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_translate BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS advanced_analytics BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS api_access BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS priority_support BOOLEAN NOT NULL DEFAULT false;

-- Drop old pricing columns that are no longer needed
ALTER TABLE plans
  DROP COLUMN IF EXISTS max_messages_per_month,
  DROP COLUMN IF EXISTS max_automation_runs_per_month,
  DROP COLUMN IF EXISTS max_ai_drafts_per_month,
  DROP COLUMN IF EXISTS max_broadcast_recipients,
  DROP COLUMN IF EXISTS stripe_price_id;

-- Delete old plans that don't fit the new model
DELETE FROM plans WHERE id IN ('free', 'starter', 'pro', 'business');

-- Starter: $49/mo, $490/yr, 3 agents, core features only
INSERT INTO plans (
  id, name, description,
  price_monthly, price_yearly, agents, max_contacts,
  broadcasts_per_month,
  ai_enabled, auto_translate, advanced_analytics,
  api_access, priority_support
) VALUES (
  'starter', 'Starter',
  'For small teams getting started with WhatsApp CRM',
  49, 490, 3, 5000,
  5000,
  false, false, false,
  false, false
);

-- Professional: $99/mo, $990/yr, 10 agents, AI features
INSERT INTO plans (
  id, name, description,
  price_monthly, price_yearly, agents, max_contacts,
  broadcasts_per_month,
  ai_enabled, auto_translate, advanced_analytics,
  api_access, priority_support
) VALUES (
  'professional', 'Professional',
  'For growing teams that want AI-powered productivity',
  99, 990, 10, 50000,
  50000,
  true, true, true,
  false, false
);

-- Business: $199/mo, $1990/yr, unlimited agents, all features
INSERT INTO plans (
  id, name, description,
  price_monthly, price_yearly, agents, max_contacts,
  broadcasts_per_month,
  ai_enabled, auto_translate, advanced_analytics,
  api_access, priority_support
) VALUES (
  'business', 'Business',
  'For teams that need scale and custom integrations',
  199, 1990, NULL, NULL,
  NULL,
  true, true, true,
  true, true
);

-- Update existing accounts to use 'starter' if they're on 'free'
UPDATE accounts SET plan = 'starter' WHERE plan = 'free';
