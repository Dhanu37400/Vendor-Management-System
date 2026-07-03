-- ============================================================================
-- 99_verify_pgadmin.sql
-- Same checks as 99_verify.sql but WITHOUT psql meta-commands (\echo), so it
-- runs in the pgAdmin Query Tool. Read-only.
--
-- HOW TO USE IN pgAdmin: pgAdmin shows the grid of only the LAST statement when
-- you run a whole file. So run the TWO queries below SEPARATELY:
--   1) select the "SUMMARY" query (between the >>> markers) and press F5;
--   2) then select the "DISTINCT STATUS" query at the bottom and press F5.
-- ============================================================================

-- >>> SUMMARY (select these lines and run) >>>------------------------------
SELECT * FROM (
  VALUES
    -- ---- row counts: source vs migrated ----
    ('counts', 'users: source (valid email)',
       (SELECT count(*) FROM staging.mm_user_1 WHERE e_mail IS NOT NULL AND position('@' IN e_mail) > 1)),
    ('counts', 'users: migrated',
       (SELECT count(*) FROM users WHERE id LIKE 'u\_%' ESCAPE '\')),
    ('counts', 'vendors: source (valid PAN)',
       (SELECT count(*) FROM staging.vc_vendor_request_details WHERE pan_no IS NOT NULL AND length(btrim(pan_no)) = 10)),
    ('counts', 'vendors: migrated',
       (SELECT count(*) FROM vendors WHERE id LIKE 'v\_%' ESCAPE '\')),
    ('counts', 'pan_entities: source (distinct)',
       (SELECT count(DISTINCT upper(btrim(pan_no))) FROM staging.vc_vendor_request_details WHERE pan_no IS NOT NULL AND length(btrim(pan_no)) = 10)),
    ('counts', 'pan_entities: migrated',
       (SELECT count(*) FROM pan_entities WHERE id LIKE 'pan\_%' ESCAPE '\')),
    ('counts', 'documents: source (vendor present)',
       (SELECT count(*) FROM staging.kyc_documents kd JOIN vendors v ON v.id = 'v_' || btrim(kd.vendor_id))),
    ('counts', 'documents: migrated',
       (SELECT count(*) FROM vendor_documents WHERE id LIKE 'vd\_%' ESCAPE '\')),

    -- ---- skipped / needs attention ----
    ('skipped', 'vendors skipped: missing/invalid PAN',
       (SELECT count(*) FROM staging.vc_vendor_request_details WHERE pan_no IS NULL OR length(btrim(pan_no)) <> 10)),
    ('skipped', 'users skipped: missing/invalid email',
       (SELECT count(*) FROM staging.mm_user_1 WHERE e_mail IS NULL OR position('@' IN e_mail) <= 1)),
    ('skipped', 'vendors with UNRESOLVED status (-> Active/COMPLETED)',
       (SELECT count(*) FROM staging.vc_vendor_request_details vc
          LEFT JOIN staging.status_map sm ON sm.legacy_status = lower(btrim(vc.status))
         WHERE vc.pan_no IS NOT NULL AND length(btrim(vc.pan_no)) = 10 AND sm.legacy_status IS NULL)),

    -- ---- unmatched master joins (left NULL / fallback) ----
    ('unmatched', 'bank accounts: no bank_master match',
       (SELECT count(*) FROM vendor_bank_accounts WHERE id LIKE 'vb\_%' ESCAPE '\' AND bank_master_id IS NULL)),
    ('unmatched', 'bank accounts: no state match',
       (SELECT count(*) FROM vendor_bank_accounts WHERE id LIKE 'vb\_%' ESCAPE '\' AND state_id IS NULL)),
    ('unmatched', 'documents fell back to Others doctype',
       (SELECT count(*) FROM vendor_documents vd WHERE vd.id LIKE 'vd\_%' ESCAPE '\'
          AND vd.document_type_id = (SELECT id FROM document_types WHERE name = 'Others'))),
    ('unmatched', 'vendors initiated by migration-system (CREATED_BY unresolved)',
       (SELECT count(*) FROM vendors WHERE id LIKE 'v\_%' ESCAPE '\' AND initiator_id = 'u_migration_system')),

    -- ---- FK / orphan integrity (every value MUST be 0) ----
    ('integrity (must be 0)', 'vendors -> bad pan_entity_id',
       (SELECT count(*) FROM vendors v WHERE v.id LIKE 'v\_%' ESCAPE '\'
          AND NOT EXISTS (SELECT 1 FROM pan_entities p WHERE p.id = v.pan_entity_id))),
    ('integrity (must be 0)', 'vendors -> bad initiator_id',
       (SELECT count(*) FROM vendors v WHERE v.id LIKE 'v\_%' ESCAPE '\'
          AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = v.initiator_id))),
    ('integrity (must be 0)', 'profiles -> bad vendor_id',
       (SELECT count(*) FROM vendor_profiles vp WHERE vp.id LIKE 'vp\_%' ESCAPE '\'
          AND NOT EXISTS (SELECT 1 FROM vendors v WHERE v.id = vp.vendor_id))),
    ('integrity (must be 0)', 'bank accounts -> bad vendor_id',
       (SELECT count(*) FROM vendor_bank_accounts vb WHERE vb.id LIKE 'vb\_%' ESCAPE '\'
          AND NOT EXISTS (SELECT 1 FROM vendors v WHERE v.id = vb.vendor_id))),
    ('integrity (must be 0)', 'documents -> bad uploaded_by',
       (SELECT count(*) FROM vendor_documents vd WHERE vd.id LIKE 'vd\_%' ESCAPE '\'
          AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = vd.uploaded_by)))
) AS report(section, metric, value)
ORDER BY section, metric;
-- <<< end SUMMARY <<<--------------------------------------------------------


-- >>> DISTINCT LEGACY STATUS (run separately; use this to fill status_map) >>>
SELECT lower(btrim(status)) AS legacy_status, count(*) AS rows
FROM staging.vc_vendor_request_details
GROUP BY 1
ORDER BY 2 DESC;
-- <<< end DISTINCT STATUS <<<------------------------------------------------
