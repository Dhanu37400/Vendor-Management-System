# Legacy Oracle → Postgres data migration

Plain-SQL ETL that moves the legacy Oracle VMS (`KMFVENDMGMT`) into the new
Postgres/Prisma schema. Source DDL: [../../ai/VMS_data_structure.sql](../../ai/VMS_data_structure.sql).
Target schema: [../schema.prisma](../schema.prisma). Full rationale: the approved plan at
`~/.claude/plans/create-a-plan-to-glimmering-widget.md`.

## Approach

1. Export the in-scope Oracle tables to CSV.
2. Load the CSVs into a Postgres `staging` schema (raw text columns, no constraints).
3. Transform `staging → app tables` with idempotent `INSERT … SELECT … ON CONFLICT` SQL.

**Scope** — clean cutover: master/reference data + active vendors + users. No approval/
workflow history. Document **metadata only** (files stay in the legacy store for now).

**Master data is NOT migrated.** `BankMaster`, `State`, `KotakGroupCompany`, `DocumentType`
come from `npx prisma db seed`. The vendor transforms *join against* those seeded rows.

## In-scope legacy tables

| Oracle table | → target |
|---|---|
| `MM_USER_1` | `users` (AD shadow rows, keyed by email) |
| `VC_VENDOR_REQUEST_DETAILS` | `pan_entities` + `vendors` + `vendor_profiles` + `vendor_contacts` + `vendor_bank_accounts` |
| `KYC_DOCUMENTS` | `vendor_documents` (metadata only) |

## Prerequisites

```bash
npx prisma migrate deploy   # app schema must exist
npx prisma db seed          # seed master/reference data — REQUIRED before migration
```

## Step 1 — Export Oracle tables to CSV

From the Oracle side (SQL Developer "Export → CSV", or SQLcl `SET SQLFORMAT CSV`),
produce **UTF-8, comma-delimited, header-row, double-quoted** files named exactly:

- `mm_user_1.csv`
- `vc_vendor_request_details.csv`
- `kyc_documents.csv`

Place them in `./data/` (this folder, gitignored). Watch for embedded newlines/commas
in the 4000-char comment columns — keep quoting on.

## Step 2 — Run

```powershell
# Windows
./run.ps1
```
```bash
# Linux / macOS
./run.sh
```

Both wrap `psql "$DATABASE_URL" -f <file>` in order:

| File | Does |
|---|---|
| `00_staging_schema.sql` | create `staging` schema + mirror tables (idempotent) |
| *(manual `\copy` — see runner)* | load the three CSVs into staging |
| `10_setup.sql` | migration-system user + `role_map` / `status_map` / `doctype_map` lookups |
| `20_users.sql` | `MM_USER_1` → `users` |
| `30_pan_entities.sql` | DISTINCT PAN → `pan_entities` |
| `40_vendors.sql` | `vendors` |
| `50_vendor_children.sql` | profiles, contacts, bank accounts, documents |
| `99_verify.sql` | row-count + FK/orphan reconciliation (psql) |
| `99_verify_pgadmin.sql` | same checks, no `\echo` — for the pgAdmin Query Tool |

Every transform is **idempotent** — re-running adds zero rows.

## Step 2 (alternative) — Run in pgAdmin

pgAdmin's Query Tool runs plain SQL but **not** psql meta-commands — the `\copy`
loads and the `\echo` lines in `99_verify.sql` will throw `syntax error at "\"`.
Use the Import wizard for loading and `99_verify_pgadmin.sql` for verification.

> Uses the **desktop** pgAdmin (the Import wizard reads files from your own machine).
> On the server-hosted/web build the file picker points at the *server's* filesystem
> instead — put the CSVs there, or just use the CLI runner.

1. **Connect** to the target DB → open **Query Tool** (right-click DB → Query Tool).
2. **Create staging tables** — open `00_staging_schema.sql`, press **F5**.
3. **Load the 3 CSVs** (replaces `\copy`). Expand **Schemas → staging → Tables**; for
   each of `mm_user_1`, `vc_vendor_request_details`, `kyc_documents`:
   - re-run only: first run `TRUNCATE staging.<table>;` (the wizard *appends*),
   - right-click the table → **Import/Export Data… → Import**,
   - Filename = matching CSV, Format `csv`, Header **ON**, Delimiter `,`, Encoding `UTF8` → **OK**.
4. **Run transforms in order** — open each and press **F5**:
   `10_setup.sql` → `20_users.sql` → `30_pan_entities.sql` → `40_vendors.sql` → `50_vendor_children.sql`.
5. **Verify** — open `99_verify_pgadmin.sql` and run its **two queries separately**
   (pgAdmin only shows the last statement's grid): the SUMMARY block, then the
   DISTINCT-STATUS block.

Note: prerequisites (`prisma migrate deploy`, `prisma db seed`) are still CLI —
pgAdmin can't run them. The transforms remain idempotent, so re-running `10`–`50`
is always safe; only re-imports need the `TRUNCATE` first.

## Before you run on real data — TODOs baked into the SQL

These are scaffolded with best-guess defaults; confirm against the actual export:

1. **`staging.status_map`** (in `10_setup.sql`) — run
   `SELECT DISTINCT status FROM staging.vc_vendor_request_details;` and fill the real
   legacy `STATUS` → (`vendor.status`, `workflow_status`) mapping.
2. **`staging.role_map`** — legacy `DESIGNATION_CODE` → new role name (business input).
   Unmapped users fall back to `Account Manager` + `is_active=false`.
3. **`staging.doctype_map`** — legacy `KYC_DOCUMENTS.DOCID` → new `DocumentType.name`.
   Unmapped docs fall back to `Others`.
4. **GST composite polarity** (`40_vendors.sql`) — confirm whether
   `GST_COMPOSITE_TAX_PAYER = 'YES'` means the vendor *is* / *is not* a corporate taxpayer.
5. **Email = AD UPN** — `users` are linked to Azure AD by email on first login
   (`allowDangerousEmailAccountLinking`). Confirm `MM_USER_1.E_MAIL` is the real UPN.
   Rows without a valid email are skipped (logged by `99_verify.sql`).
