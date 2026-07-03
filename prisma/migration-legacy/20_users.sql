-- ============================================================================
-- 20_users.sql
-- MM_USER_1 -> users, as Azure-AD "shadow" rows.
--   * Keyed by email (the AD link key). Rows without a usable email are skipped
--     (reported by 99_verify.sql); they only matter if referenced as a vendor
--     initiator, where 40_vendors.sql falls back to the migration-system user.
--   * password = '' so the Credentials provider rejects them — AD is the only
--     way in. allowDangerousEmailAccountLinking links AD login to these rows.
--   * No `accounts` rows: NextAuth's PrismaAdapter writes the AD Account on
--     first login.
--   * id = 'u_' || legacy USER_ID (stable, unique on the legacy PK).
-- Idempotent: ON CONFLICT (email) DO NOTHING.
-- NOTE: employee_id is intentionally left NULL to avoid unique-constraint
-- aborts on duplicate/legacy-vs-seed employee codes. Backfill separately if needed.
-- ============================================================================

INSERT INTO users (id, name, email, password, role, role_id, "emailVerified", is_active, "updatedAt")
SELECT
  'u_' || btrim(s.user_id)                                            AS id,
  NULLIF(btrim(coalesce(s.first_name,'') || ' ' || coalesce(s.last_name,'')), '') AS name,
  s.email                                                             AS email,
  ''                                                                  AS password,
  'INTERNAL'                                                          AS role,
  COALESCE(
    (SELECT r.id FROM roles r
       JOIN staging.role_map rm ON rm.role_name = r.name
      WHERE rm.designation_code = btrim(s.designation_code)),
    (SELECT id FROM roles WHERE name = 'Account Manager')
  )                                                                   AS role_id,
  now()                                                               AS "emailVerified",
  -- FREEZE='YES' => frozen/inactive; unmapped-role users also default inactive (pending review)
  (upper(btrim(coalesce(s.freeze,'NO'))) <> 'YES')
    AND EXISTS (SELECT 1 FROM staging.role_map rm WHERE rm.designation_code = btrim(s.designation_code))
                                                                      AS is_active,
  now()                                                               AS "updatedAt"
FROM (
  -- one row per email (lowest user_id wins), only rows with a plausible email
  SELECT DISTINCT ON (lower(btrim(e_mail)))
    user_id, first_name, last_name, designation_code, "freeze",
    lower(btrim(e_mail)) AS email
  FROM staging.mm_user_1
  WHERE e_mail IS NOT NULL
    AND position('@' IN e_mail) > 1
  ORDER BY lower(btrim(e_mail)), btrim(user_id)
) s
ON CONFLICT (email) DO NOTHING;
