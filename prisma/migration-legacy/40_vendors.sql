-- ============================================================================
-- 40_vendors.sql
-- VC_VENDOR_REQUEST_DETAILS -> vendors (core row only; children in 50_*).
--   * id            = 'v_' || legacy VENDOR_ID
--   * pan_entity_id = 'pan_' || normalized PAN (created in 30_*)
--   * initiator_id  = migrated user resolved from CREATED_BY (via email), else
--                     the migration-system user
--   * status / workflow_status from staging.status_map (10_setup.sql)
-- Only rows with a valid 10-char PAN are migrated (FK to pan_entities).
-- created_at is left to default(now()); see note below to preserve the legacy
-- CREATION_DATE once its exact text format is confirmed.
-- Idempotent: ON CONFLICT (id) DO NOTHING.
-- ============================================================================

INSERT INTO vendors (
  id, initiator_id, pan_entity_id, business_name, nature_of_business,
  gst_number, is_gst_corporate_taxpayer, pan_number, pan_holder_name,
  msme_number, is_registered_msme, website, oracle_vendor_code,
  status, workflow_status, updated_at
)
SELECT
  'v_' || btrim(vc.vendor_id),
  COALESCE(
    (SELECT u.id FROM users u
       JOIN staging.mm_user_1 mu ON lower(btrim(mu.e_mail)) = u.email
      WHERE btrim(mu.user_id) = btrim(vc.created_by)
      LIMIT 1),
    'u_migration_system'
  )                                                                     AS initiator_id,
  'pan_' || upper(btrim(vc.pan_no))                                     AS pan_entity_id,
  COALESCE(NULLIF(btrim(vc.legal_name), ''),
           NULLIF(btrim(vc.name_of_the_company), ''), 'UNKNOWN')        AS business_name,
  NULLIF(btrim(vc.nature_of_business), '')                             AS nature_of_business,
  NULLIF(btrim(vc.gstn), '')                                           AS gst_number,
  -- TODO(confirm polarity): treats GST_COMPOSITE_TAX_PAYER='YES' as NOT a corporate taxpayer.
  (upper(btrim(COALESCE(vc.gst_composite_tax_payer, ''))) <> 'YES')     AS is_gst_corporate_taxpayer,
  upper(btrim(vc.pan_no))                                               AS pan_number,
  COALESCE(NULLIF(btrim(vc.owner_name), ''),
           NULLIF(btrim(vc.legal_name), ''), 'UNKNOWN')                 AS pan_holder_name,
  NULLIF(btrim(vc.registration_no), '')                               AS msme_number,
  (upper(btrim(COALESCE(vc.gst_registered_as_msme, 'NO'))) = 'YES')     AS is_registered_msme,
  NULLIF(btrim(vc.website), '')                                        AS website,
  NULLIF(btrim(vc.vendor_code), '')                                   AS oracle_vendor_code,
  COALESCE(sm.vendor_status, 'Active')                                 AS status,
  CASE WHEN sm.legacy_status IS NOT NULL THEN sm.workflow_status ELSE 'COMPLETED' END AS workflow_status,
  now()                                                                AS updated_at
  -- To preserve the legacy creation date, add `created_at` to the column list and
  -- a guarded cast here, e.g.: COALESCE(to_timestamp(NULLIF(btrim(vc.creation_date),''),
  --   'DD-MON-RR HH.MI.SS.FF AM'), now())  -- adjust the format to the real export.
FROM staging.vc_vendor_request_details vc
LEFT JOIN staging.status_map sm ON sm.legacy_status = lower(btrim(vc.status))
WHERE vc.vendor_id IS NOT NULL
  AND vc.pan_no IS NOT NULL
  AND length(btrim(vc.pan_no)) = 10
ON CONFLICT (id) DO NOTHING;
