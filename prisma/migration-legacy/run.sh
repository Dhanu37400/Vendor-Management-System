#!/usr/bin/env bash
# Runs the legacy->Postgres migration end to end (Linux / macOS).
# Requires: psql on PATH, DATABASE_URL set, CSVs in ./data/ (see README).
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA="$DIR/data"
: "${DATABASE_URL:?DATABASE_URL is not set}"

run_sql() {
  echo ">> $1"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$DIR/$1"
}

copy_csv() {  # table, csv
  local path="$DATA/$2"
  [ -f "$path" ] || { echo "Missing CSV: $path" >&2; exit 1; }
  echo ">> load $1 <- $2"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
    -c "TRUNCATE $1;" \
    -c "\\copy $1 FROM '$path' WITH (FORMAT csv, HEADER true)"
}

# 1. staging schema
run_sql 00_staging_schema.sql

# 2. load CSV exports into staging (truncate-then-copy => idempotent)
copy_csv staging.mm_user_1                 mm_user_1.csv
copy_csv staging.vc_vendor_request_details vc_vendor_request_details.csv
copy_csv staging.kyc_documents             kyc_documents.csv

# 3. transforms + verify
run_sql 10_setup.sql
run_sql 20_users.sql
run_sql 30_pan_entities.sql
run_sql 40_vendors.sql
run_sql 50_vendor_children.sql
run_sql 99_verify.sql

echo "Migration complete."
