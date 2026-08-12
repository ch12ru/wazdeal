-- ============================================================
-- 049_starter_analytics.sql
--
-- Starter plan should have basic analytics too.
-- Professional and Business get advanced analytics.
-- ============================================================

UPDATE plans
SET advanced_analytics = true
WHERE id = 'starter';
