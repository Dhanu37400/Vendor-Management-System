-- ============================================================================
-- 50_vendor_children.sql
-- Fan-out children of each migrated vendor:
--   vendor_profiles, vendor_contacts, vendor_bank_accounts, vendor_documents.
-- All join `vendors` on id = 'v_' || legacy VENDOR_ID, so only successfully
-- migrated vendors get children. Master FKs (bank_master_id, state_id,
-- kotak_group_company_id, document_type_id) join the SEEDED tables by name,
-- with NULL / 'Others' fallbacks where there's no match.
-- Idempotent: ON CONFLICT DO NOTHING throughout.
-- Tri-state YES/NO/blank -> true/false/NULL.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- vendor_profiles  (one per vendor; vendor_id is unique)
-- ---------------------------------------------------------------------------
INSERT INTO vendor_profiles (
  id, vendor_id, business_address, business_city, business_state, business_postal_code,
  payment_frequency, paygroup, nature_of_experience, e_invoice,
  is_existing_kotak_vendor, kotak_group_company_id,
  is_related_to_broker, broker_name,
  is_related_to_employee, related_employee_name, related_employee_id,
  background_checks_performed, background_checks_remarks,
  is_vendor_referred, referred_by_employee_name,
  reason_for_vendor_selection, updated_at
)
SELECT
  'vp_' || btrim(vc.vendor_id),
  'v_'  || btrim(vc.vendor_id),
  NULLIF(btrim(vc.address), ''),
  NULLIF(btrim(vc.vendor_city), ''),
  NULLIF(btrim(vc.vendor_state), ''),
  NULLIF(btrim(vc.vendor_pincode), ''),
  NULLIF(btrim(vc.vendor_frequency), ''),
  NULLIF(btrim(vc.paygroup), ''),
  NULLIF(btrim(vc.nature_of_expense), ''),
  CASE WHEN upper(btrim(vc.invoice_applicable)) = 'YES' THEN true
       WHEN upper(btrim(vc.invoice_applicable)) = 'NO'  THEN false ELSE NULL END,
  CASE WHEN upper(btrim(vc.existing_vendor)) = 'YES' THEN true
       WHEN upper(btrim(vc.existing_vendor)) = 'NO'  THEN false ELSE NULL END,
  (SELECT k.id FROM kotak_group_companies k
     WHERE lower(btrim(k.name)) = lower(btrim(vc.name_of_the_company)) LIMIT 1),
  CASE WHEN upper(btrim(vc.related_to_broker)) = 'YES' THEN true
       WHEN upper(btrim(vc.related_to_broker)) = 'NO'  THEN false ELSE NULL END,
  NULLIF(btrim(vc.broker_name), ''),
  CASE WHEN upper(btrim(vc.related_to_employee)) = 'YES' THEN true
       WHEN upper(btrim(vc.related_to_employee)) = 'NO'  THEN false ELSE NULL END,
  NULLIF(btrim(vc.employee_name), ''),
  NULLIF(btrim(vc.employee_code), ''),
  CASE WHEN upper(btrim(vc.bg_check_performed)) = 'YES' THEN true
       WHEN upper(btrim(vc.bg_check_performed)) = 'NO'  THEN false ELSE NULL END,
  NULLIF(btrim(vc.bg_check_performed_details), ''),
  CASE WHEN upper(btrim(vc.vendor_referred)) = 'YES' THEN true
       WHEN upper(btrim(vc.vendor_referred)) = 'NO'  THEN false ELSE NULL END,
  NULLIF(btrim(vc.vendor_referred_by), ''),
  NULLIF(btrim(vc.vendor_selection_reason), ''),
  now()
FROM staging.vc_vendor_request_details vc
JOIN vendors v ON v.id = 'v_' || btrim(vc.vendor_id)
ON CONFLICT (vendor_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- vendor_contacts  (single primary contact from SPOC fields)
-- ---------------------------------------------------------------------------
INSERT INTO vendor_contacts (id, vendor_id, contact_name, email, phone_number, is_primary)
SELECT
  'vc_' || btrim(vc.vendor_id),
  'v_'  || btrim(vc.vendor_id),
  COALESCE(NULLIF(btrim(vc.vendor_spoc_name), ''), 'UNKNOWN'),
  COALESCE(NULLIF(lower(btrim(vc.email)), ''), ''),
  COALESCE(NULLIF(btrim(vc.vendor_contact_number), ''), ''),
  true
FROM staging.vc_vendor_request_details vc
JOIN vendors v ON v.id = 'v_' || btrim(vc.vendor_id)
WHERE COALESCE(btrim(vc.vendor_spoc_name), '') <> ''
   OR COALESCE(btrim(vc.email), '') <> ''
   OR COALESCE(btrim(vc.vendor_contact_number), '') <> ''
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- vendor_bank_accounts  (one per vendor; skipped when no account number)
-- bank_master_id / state_id resolved against SEEDED masters by name (NULL ok).
-- verification_status defaults to NOT_VERIFIED.
-- ---------------------------------------------------------------------------
INSERT INTO vendor_bank_accounts (
  id, vendor_id, bank_master_id, bank_name, account_number, ifsc_code,
  account_holder_name, account_type, address, state_id, city, pin_code
)
SELECT
  'vb_' || btrim(vc.vendor_id),
  'v_'  || btrim(vc.vendor_id),
  (SELECT b.id FROM bank_masters b
     WHERE lower(btrim(b.name)) = lower(btrim(vc.bank_name)) LIMIT 1),
  COALESCE(NULLIF(btrim(vc.bank_name), ''), 'UNKNOWN'),
  btrim(vc.acc_no),
  COALESCE(NULLIF(upper(btrim(vc.ifsc_code)), ''), ''),
  COALESCE(NULLIF(btrim(vc.owner_name), ''), NULLIF(btrim(vc.legal_name), ''), 'UNKNOWN'),
  COALESCE(NULLIF(btrim(vc.acc_type), ''), 'Unknown'),
  NULLIF(btrim(vc.bank_address), ''),
  (SELECT st.id FROM states st
     WHERE lower(btrim(st.name)) = lower(btrim(vc.bank_state)) LIMIT 1),
  NULLIF(btrim(vc.bank_city), ''),
  NULLIF(btrim(vc.bank_pincode), '')
FROM staging.vc_vendor_request_details vc
JOIN vendors v ON v.id = 'v_' || btrim(vc.vendor_id)
WHERE COALESCE(btrim(vc.acc_no), '') <> ''
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- vendor_documents  (metadata only — files are NOT moved; URL is a placeholder)
-- document_type_id from staging.doctype_map -> seeded document_types, else 'Others'.
-- uploaded_by resolved from legacy CREATED_BY (via email), else migration-system.
-- ---------------------------------------------------------------------------
INSERT INTO vendor_documents (
  id, vendor_id, document_type_id, document_url, file_name, file_size, mime_type, uploaded_by
)
SELECT
  'vd_' || btrim(kd.srno),
  'v_'  || btrim(kd.vendor_id),
  COALESCE(
    (SELECT dt.id FROM document_types dt
       JOIN staging.doctype_map dm ON dm.doc_type_name = dt.name
      WHERE dm.legacy_docid = btrim(kd.docid)),
    (SELECT id FROM document_types WHERE name = 'Others')
  ),
  'legacy://kyc/' || COALESCE(NULLIF(btrim(kd.filename), ''), 'unknown'),
  COALESCE(NULLIF(btrim(kd.filename), ''), 'unknown'),
  0,                                          -- size unknown until files are moved
  'application/octet-stream',                 -- refine from extension when files are migrated
  COALESCE(
    (SELECT u.id FROM users u
       JOIN staging.mm_user_1 mu ON lower(btrim(mu.e_mail)) = u.email
      WHERE btrim(mu.user_id) = btrim(kd.created_by) LIMIT 1),
    'u_migration_system'
  )
FROM staging.kyc_documents kd
JOIN vendors v ON v.id = 'v_' || btrim(kd.vendor_id)
WHERE kd.srno IS NOT NULL
ON CONFLICT (id) DO NOTHING;
