-- ============================================================
-- whatsapp_config: add app_secret column for per-account
-- webhook signature verification.
--
-- In the unified model, a single META_APP_SECRET in env works
-- for all inbound webhooks because every account subscribes via
-- the same Meta App. In multi-tenant / BYO scenarios (or when
-- customers migrate from embedded signup to their own Meta App),
-- each phone number can be subscribed under a DIFFERENT Meta App
-- and therefore signed with a different App Secret.
--
-- This column allows accounts to optionally store their own
-- Meta App Secret (encrypted, same as access_token + verify_token).
-- The webhook signature verifier will use the per-account secret
-- when present, falling back to the global META_APP_SECRET env
-- var for backwards compatibility.
--
-- Idempotent — safe to re-run.
-- ============================================================

ALTER TABLE whatsapp_config
  ADD COLUMN IF NOT EXISTS app_secret TEXT;

-- Column is intentionally nullable — existing rows keep working
-- with the global META_APP_SECRET fallback. New configs that
-- collect an app_secret will have it set.
