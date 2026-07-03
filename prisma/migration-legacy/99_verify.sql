-- ============================================================================
-- 99_verify.sql
-- Read-only reconciliation + data-quality report. Run after the transforms.
-- Nothing here mutates data. Review every "skipped/unmatched" count.
-- ============================================================================

\echo '================ ROW COUNTS (staging -> target) ================'
SELECT 'mm_user_1 (with valid email)' AS source,
       (SELECT count(*) FROM staging.mm_user_1 WHERE e_mail IS NOT NULL AND position('@' IN e_mail) > 1) AS source_rows,
       (SELECT count(*) FROM users WHERE id LIKE 'u\_%' ESCAPE '\') AS migrated
UNION ALL
SELECT 'vc_vendor_request_details (valid PAN)',
       (SELECT count(*) FROM staging.vc_vendor_request_details WHERE pan_no IS NOT NULL AND length(btrim(pan_no)) = 10),
       (SELECT count(*) FROM vendors WHERE id LIKE 'v\_%' ESCAPE '\')
UNION ALL
SELECT 'distinct PANs',
       (SELECT count(DISTINCT upper(btrim(pan_no))) FROM staging.vc_vendor_request_details WHERE pan_no IS NOT NULL AND length(btrim(pan_no)) = 10),
       (SELECT count(*) FROM pan_entities WHERE id LIKE 'pan\_%' ESCAPE '\')
UNION ALL
SELECT 'kyc_documents (vendor present)',
       (SELECT count(*) FROM staging.kyc_documents kd JOIN vendors v ON v.id = 'v_' || btrim(kd.vendor_id)),
       (SELECT count(*) FROM vendor_documents WHERE id LIKE 'vd\_%' ESCAPE '\');

\echo '================ SKIPPED ROWS (need attention) ================'
SELECT 'vendors skipped: missing/invalid PAN' AS issue,
       count(*) AS rows
FROM staging.vc_vendor_request_details
WHERE pan_no IS NULL OR length(btrim(pan_no)) <> 10
UNION ALL
SELECT 'users skipped: missing/invalid email',
       count(*)
FROM staging.mm_user_1
WHERE e_mail IS NULL OR position('@' IN e_mail) <= 1
UNION ALL
SELECT 'vendors with UNRESOLVED status (fell back to Active/COMPLETED)',
       count(*)
FROM staging.vc_vendor_request_details vc
LEFT JOIN staging.status_map sm ON sm.legacy_status = lower(btrim(vc.status))
WHERE vc.pan_no IS NOT NULL AND length(btrim(vc.pan_no)) = 10
  AND sm.legacy_status IS NULL;

\echo '================ DISTINCT LEGACY STATUS (build status_map from this) ================'
SELECT lower(btrim(status)) AS legacy_status, count(*) AS rows
FROM staging.vc_vendor_request_details
GROUP BY 1 ORDER BY 2 DESC;

\echo '================ UNMATCHED MASTER JOINS (left NULL) ================'
SELECT 'bank accounts with NO bank_master match' AS issue, count(*) AS rows
FROM vendor_bank_accounts WHERE id LIKE 'vb\_%' ESCAPE '\' AND bank_master_id IS NULL
UNION ALL
SELECT 'bank accounts with NO state match',
       count(*) FROM vendor_bank_accounts WHERE id LIKE 'vb\_%' ESCAPE '\' AND state_id IS NULL
UNION ALL
SELECT 'documents fell back to Others doctype',
       count(*) FROM vendor_documents vd
       WHERE vd.id LIKE 'vd\_%' ESCAPE '\'
         AND vd.document_type_id = (SELECT id FROM document_types WHERE name = 'Others')
UNION ALL
SELECT 'vendors initiated by migration-system (CREATED_BY unresolved)',
       count(*) FROM vendors WHERE id LIKE 'v\_%' ESCAPE '\' AND initiator_id = 'u_migration_system';

\echo '================ FK / ORPHAN INTEGRITY (must all be 0) ================'
SELECT 'vendors -> bad pan_entity_id' AS check, count(*) AS bad_rows
FROM vendors v WHERE v.id LIKE 'v\_%' ESCAPE '\'
  AND NOT EXISTS (SELECT 1 FROM pan_entities p WHERE p.id = v.pan_entity_id)
UNION ALL
SELECT 'vendors -> bad initiator_id', count(*)
FROM vendors v WHERE v.id LIKE 'v\_%' ESCAPE '\'
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = v.initiator_id)
UNION ALL
SELECT 'profiles -> bad vendor_id', count(*)
FROM vendor_profiles vp WHERE vp.id LIKE 'vp\_%' ESCAPE '\'
  AND NOT EXISTS (SELECT 1 FROM vendors v WHERE v.id = vp.vendor_id)
UNION ALL
SELECT 'bank accounts -> bad vendor_id', count(*)
FROM vendor_bank_accounts vb WHERE vb.id LIKE 'vb\_%' ESCAPE '\'
  AND NOT EXISTS (SELECT 1 FROM vendors v WHERE v.id = vb.vendor_id)
UNION ALL
SELECT 'documents -> bad uploaded_by', count(*)
FROM vendor_documents vd WHERE vd.id LIKE 'vd\_%' ESCAPE '\'
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = vd.uploaded_by);

\echo '================ Done. Re-run the full set to confirm idempotency (counts must not grow). ================'
