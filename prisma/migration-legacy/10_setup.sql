-- ============================================================================
-- 10_setup.sql
-- Migration-system fallback user + lookup tables (role / status / doctype maps).
-- No master/reference data is created here — that comes from `prisma db seed`.
-- This file is the source of truth for the lookup maps: it DELETEs + re-INSERTs
-- them on every run, so edit the scaffolded rows below and re-run to apply.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Fallback initiator/uploader user. Used wherever a legacy CREATED_BY can't be
-- resolved to a migrated user. Inactive (system row; login is via AD anyway).
-- ---------------------------------------------------------------------------
INSERT INTO users (id, name, email, password, role, role_id, "emailVerified", is_active, "updatedAt")
SELECT
  'u_migration_system',
  'Migration System',
  'migration-system@vms.local',
  '',                                   -- AD-only everywhere; empty password blocks credentials login
  'INTERNAL',
  (SELECT id FROM roles WHERE name = 'Account Manager'),
  now(),
  false,
  now()
ON CONFLICT (email) DO NOTHING;

-- ---------------------------------------------------------------------------
-- role_map: legacy MM_USER_1.DESIGNATION_CODE -> new role name.
-- TODO(business): fill with the real designation→role mapping. Unmapped users
-- fall back to 'Account Manager' + is_active=false in 20_users.sql.
-- role_name MUST match a seeded roles.name exactly.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staging.role_map (
  designation_code text PRIMARY KEY,
  role_name        text NOT NULL
);
DELETE FROM staging.role_map;
INSERT INTO staging.role_map (designation_code, role_name) VALUES
  -- ('1', 'Branch Manager'),
  -- ('2', 'Procurement Manager'),
  -- ('3', 'Finance Lead'),
  ('__placeholder__', 'Account Manager')   -- harmless no-op row; replace with real codes
;

-- ---------------------------------------------------------------------------
-- status_map: legacy VC_VENDOR_REQUEST_DETAILS.STATUS -> (vendor.status, workflow_status).
-- vendor.status MUST be one of VENDOR_STATUS (lib/vendor/vendor-status.ts):
--   Draft | Submitted | Pending Review | Pending | Approved | Active | Inactive
--   | Rejected | Suspended | Blacklisted
-- workflow_status is one of IN_PROGRESS | COMPLETED | REJECTED, or NULL.
-- TODO(discovery): run `SELECT DISTINCT status FROM staging.vc_vendor_request_details;`
-- and replace these best-guess rows. Unmapped statuses fall back in 40_vendors.sql
-- to ('Active','COMPLETED') — adjust that fallback if that's wrong for the cutover.
-- Match is case-insensitive (see 40_vendors.sql lower(btrim(...))).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staging.status_map (
  legacy_status   text PRIMARY KEY,   -- store lowercased
  vendor_status   text NOT NULL,
  workflow_status text                -- NULL allowed
);
DELETE FROM staging.status_map;
INSERT INTO staging.status_map (legacy_status, vendor_status, workflow_status) VALUES
  ('approved',  'Active',   'COMPLETED'),
  ('active',    'Active',   'COMPLETED'),
  ('completed', 'Active',   'COMPLETED'),
  ('pending',   'Pending',   NULL),
  ('draft',     'Draft',     NULL),
  ('rejected',  'Rejected', 'REJECTED'),
  ('inactive',  'Inactive', 'COMPLETED')
;

-- ---------------------------------------------------------------------------
-- doctype_map: legacy KYC_DOCUMENTS.DOCID -> new DocumentType.name.
-- doc_type_name MUST match a seeded document_types.name exactly. Unmapped docs
-- fall back to 'Others' in 50_vendor_children.sql.
-- TODO(discovery): join legacy KYC_DOCUMENT_MASTER (DOCID->DOCNAME) offline to
-- build this; that master table is intentionally NOT migrated.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staging.doctype_map (
  legacy_docid  text PRIMARY KEY,
  doc_type_name text NOT NULL
);
DELETE FROM staging.doctype_map;
INSERT INTO staging.doctype_map (legacy_docid, doc_type_name) VALUES
  -- ('1', 'PAN Card'),
  -- ('2', 'GST Certificate'),
  -- ('3', 'Cancelled Cheque'),
  ('__placeholder__', 'Others')   -- harmless no-op row; replace with real DOCIDs
;
