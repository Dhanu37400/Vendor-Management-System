-- ============================================================================
-- 30_pan_entities.sql
-- DISTINCT legal PANs from VC_VENDOR_REQUEST_DETAILS -> pan_entities.
-- Every vendor needs a pan_entity_id (NOT NULL FK), so this runs before vendors.
-- entity_type mirrors derivePanEntityType() in lib/services/pan-entity.service.ts
-- (4th PAN char). id = 'pan_' || normalized PAN.
-- Idempotent: ON CONFLICT (pan_number) DO NOTHING.
-- Vendors whose PAN is missing/malformed (length <> 10) are dropped here and so
-- cannot be migrated downstream — 99_verify.sql reports the count.
-- ============================================================================

INSERT INTO pan_entities (id, pan_number, pan_holder_name, entity_type, is_active, updated_at)
SELECT
  'pan_' || s.pan,
  s.pan,
  COALESCE(s.holder, 'UNKNOWN'),
  CASE upper(substring(s.pan FROM 4 FOR 1))
    WHEN 'P' THEN 'Individual'
    WHEN 'C' THEN 'Company'
    WHEN 'H' THEN 'HUF'
    WHEN 'F' THEN 'Firm'
    WHEN 'A' THEN 'AOP'
    WHEN 'T' THEN 'Trust'
    WHEN 'B' THEN 'BOI'
    WHEN 'L' THEN 'Local Authority'
    WHEN 'J' THEN 'Artificial Juridical Person'
    WHEN 'G' THEN 'Government'
    ELSE 'Unknown'
  END,
  true,
  now()
FROM (
  SELECT DISTINCT ON (upper(btrim(pan_no)))
    upper(btrim(pan_no))                                       AS pan,
    NULLIF(btrim(COALESCE(owner_name, legal_name, '')), '')    AS holder
  FROM staging.vc_vendor_request_details
  WHERE pan_no IS NOT NULL
    AND length(btrim(pan_no)) = 10
  ORDER BY upper(btrim(pan_no)), btrim(vendor_id)
) s
ON CONFLICT (pan_number) DO NOTHING;
