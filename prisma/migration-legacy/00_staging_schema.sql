-- ============================================================================
-- 00_staging_schema.sql
-- Creates the `staging` schema and raw mirror tables for the in-scope legacy
-- Oracle tables. All columns are `text` (numbers/dates included) so CSV loads
-- never fail on type/format; the transform scripts cast as needed.
-- Idempotent: safe to re-run (IF NOT EXISTS). Does NOT touch loaded data.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS staging;

-- ---------------------------------------------------------------------------
-- MM_USER_1  → users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staging.mm_user_1 (
  user_id          text,
  first_name       text,
  last_name        text,
  password         text,
  last_pwd_change  text,
  dob              text,
  branch_code      text,
  department_code  text,
  designation_code text,
  level_code       text,
  e_mail           text,
  ad_loginflag     text,
  "freeze"         text,   -- FREEZE is a PG type/func keyword; must be quoted
  srno             text,
  employee_code    text,
  subbranch_id     text,
  inserted_by      text,
  insertion_date   text,
  updated_by       text,
  updation_date    text
);

-- ---------------------------------------------------------------------------
-- VC_VENDOR_REQUEST_DETAILS → pan_entities + vendors + profile/contacts/banks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staging.vc_vendor_request_details (
  vendor_id                   text,
  legal_name                  text,
  owner_name                  text,
  address                     text,
  vendor_state                text,
  vendor_city                 text,
  vendor_pincode              text,
  vendor_spoc_name            text,
  vendor_contact_number       text,
  email                       text,
  pan_no                      text,
  gst_composite_tax_payer     text,
  gstn                        text,
  gst_registered_as_msme      text,
  registration_no             text,
  bank_name                   text,
  bank_address                text,
  bank_state                  text,
  bank_city                   text,
  bank_pincode                text,
  ifsc_code                   text,
  acc_no                      text,
  acc_type                    text,
  paygroup                    text,
  nature_of_business          text,
  nature_of_expense           text,
  invoice_applicable          text,
  tds                         text,
  vendor_frequency            text,
  existing_vendor             text,
  name_of_the_company         text,
  related_to_broker           text,
  broker_name                 text,
  related_to_employee         text,
  employee_name               text,
  employee_code               text,
  bg_check_performed          text,
  bg_check_performed_details  text,
  reason                      text,
  vendor_referred             text,
  vendor_referred_by          text,
  vendor_selection_reason     text,
  created_by                  text,
  creation_date               text,
  status                      text,
  vendor_code                 text,
  website                     text,
  mail_sent                   text
);

-- ---------------------------------------------------------------------------
-- KYC_DOCUMENTS → vendor_documents (metadata only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staging.kyc_documents (
  srno          text,
  vendor_id     text,
  filename      text,
  creation_date text,
  created_by    text,
  docid         text
);
