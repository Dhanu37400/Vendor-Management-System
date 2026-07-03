# Runs the legacy->Postgres migration end to end (Windows / PowerShell).
# Requires: psql on PATH, $env:DATABASE_URL set, CSVs in ./data/ (see README).
$ErrorActionPreference = 'Stop'

$dir  = $PSScriptRoot
$data = Join-Path $dir 'data'

if (-not $env:DATABASE_URL) { throw 'DATABASE_URL is not set.' }

function Invoke-Sql([string]$file) {
  Write-Host ">> $file" -ForegroundColor Cyan
  & psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f (Join-Path $dir $file)
  if ($LASTEXITCODE -ne 0) { throw "psql failed on $file" }
}

function Copy-Csv([string]$table, [string]$csv) {
  $path = Join-Path $data $csv
  if (-not (Test-Path $path)) { throw "Missing CSV: $path" }
  Write-Host ">> load $table <- $csv" -ForegroundColor Cyan
  & psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -c "TRUNCATE $table;" `
        -c "\copy $table FROM '$path' WITH (FORMAT csv, HEADER true)"
  if ($LASTEXITCODE -ne 0) { throw "load failed for $table" }
}

# 1. staging schema
Invoke-Sql '00_staging_schema.sql'

# 2. load CSV exports into staging (truncate-then-copy => idempotent)
Copy-Csv 'staging.mm_user_1'                 'mm_user_1.csv'
Copy-Csv 'staging.vc_vendor_request_details' 'vc_vendor_request_details.csv'
Copy-Csv 'staging.kyc_documents'             'kyc_documents.csv'

# 3. transforms + verify
Invoke-Sql '10_setup.sql'
Invoke-Sql '20_users.sql'
Invoke-Sql '30_pan_entities.sql'
Invoke-Sql '40_vendors.sql'
Invoke-Sql '50_vendor_children.sql'
Invoke-Sql '99_verify.sql'

Write-Host 'Migration complete.' -ForegroundColor Green
