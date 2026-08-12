-- ============================================================
-- 043_seed_superadmin.sql
--
-- Ensures a superadmin account exists with known credentials.
-- Email: superadmin@wacrm.tech
-- Password: SuperAdmin123!
--
-- The auth user is created programmatically via the GoTrue admin API
-- (outside of migrations). This migration just guarantees the profile
-- row gets is_superadmin = TRUE if the user exists.
-- ============================================================

-- Promote the superadmin profile by email if it exists
UPDATE profiles
  SET is_superadmin = TRUE
WHERE email = 'superadmin@wacrm.tech';

-- If the profile doesn't exist yet but the auth user does, create the profile
INSERT INTO profiles (
  id,
  user_id,
  full_name,
  email,
  avatar_url,
  role,
  created_at,
  updated_at,
  account_id,
  account_role,
  beta_features,
  is_superadmin
)
SELECT
  gen_random_uuid(),
  u.id,
  'Super Admin',
  'superadmin@wacrm.tech',
  NULL,
  'superadmin',
  NOW(),
  NOW(),
  NULL,
  NULL,
  ARRAY[]::TEXT[],
  TRUE
FROM auth.users u
WHERE u.email = 'superadmin@wacrm.tech'
  AND NOT EXISTS (
    SELECT 1 FROM profiles p WHERE p.user_id = u.id
  )
ON CONFLICT (user_id) DO UPDATE
  SET is_superadmin = TRUE;
