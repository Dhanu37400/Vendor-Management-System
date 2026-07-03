'use server'

import * as XLSX from 'xlsx'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorService } from '@/lib/services/vendor.service'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'
import type {
  BulkDeactivateRow,
  BulkDeactivateError,
  BulkDeactivateSummary,
} from '@/lib/dto/vendor-bulk-deactivation.dto'

export type BulkDeactivateResult =
  | { success: true; summary: BulkDeactivateSummary }
  | { success: false; error: string }

const MAX_FILE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_EXTENSIONS = ['.csv', '.xlsx', '.xls']

// Expected file columns -> internal field. Header lookup is case-insensitive.
const COLUMN_PAN = 'INC_TAX_PAN_NO'
const COLUMN_CODE = 'VENDOR_CODE'
const COLUMN_NAME = 'VENDOR_NAME'

function getCell(row: Record<string, unknown>, header: string): string {
  // Build a lowercase-keyed view once per row would be cheaper, but files are
  // small; direct case-insensitive scan keeps this readable.
  const key = Object.keys(row).find(
    (k) => k.trim().toLowerCase() === header.toLowerCase(),
  )
  if (!key) return ''
  const value = row[key]
  return value == null ? '' : String(value).trim()
}

export async function bulkDeactivateVendors(
  formData: FormData,
): Promise<BulkDeactivateResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'You must be signed in to deactivate vendors.' }
  }

  if (!(await hasPermission(session.user.id, PERMISSIONS.VENDORS_DEACTIVATE))) {
    return { success: false, error: 'You do not have permission to deactivate vendors.' }
  }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: 'Please choose a CSV or Excel file to upload.' }
  }
  if (file.size > MAX_FILE_BYTES) {
    return { success: false, error: 'File is too large. The maximum size is 5 MB.' }
  }
  const lowerName = file.name.toLowerCase()
  if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return { success: false, error: 'Unsupported file type. Upload a .csv, .xlsx, or .xls file.' }
  }

  try {
    const buf = Buffer.from(await file.arrayBuffer())
    const workbook = XLSX.read(buf, { type: 'buffer' })
    const sheetName = workbook.SheetNames[0]
    if (!sheetName) {
      return { success: false, error: 'The uploaded file has no sheets.' }
    }
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[sheetName],
      { defval: '' },
    )

    if (rawRows.length === 0) {
      return { success: false, error: 'The uploaded file has no data rows.' }
    }

    // Validate the required headers exist (case-insensitive).
    const headers = new Set(
      Object.keys(rawRows[0]).map((k) => k.trim().toLowerCase()),
    )
    const missing = [COLUMN_PAN, COLUMN_CODE].filter(
      (h) => !headers.has(h.toLowerCase()),
    )
    if (missing.length > 0) {
      return {
        success: false,
        error: `Missing required column(s): ${missing.join(', ')}. Expected ${COLUMN_PAN}, ${COLUMN_CODE}, ${COLUMN_NAME}.`,
      }
    }

    // Map rows; collect per-row field-validation failures rather than aborting.
    const validRows: BulkDeactivateRow[] = []
    const preErrors: BulkDeactivateError[] = []

    rawRows.forEach((raw, index) => {
      const rowNumber = index + 2 // +1 header, +1 for 1-based display
      const panNumber = getCell(raw, COLUMN_PAN).toUpperCase()
      const vendorCode = getCell(raw, COLUMN_CODE)
      const vendorName = getCell(raw, COLUMN_NAME)

      if (!panNumber || !vendorCode) {
        preErrors.push({
          rowNumber,
          panNumber,
          vendorCode,
          reason: !panNumber && !vendorCode
            ? 'Missing PAN and Vendor Code'
            : !panNumber
              ? 'Missing PAN'
              : 'Missing Vendor Code',
        })
        return
      }
      validRows.push({ rowNumber, panNumber, vendorCode, vendorName })
    })

    const summary = await vendorService.deactivateFromRows(
      validRows,
      { userId: session.user.id },
    )

    // Merge file-level validation errors and reflect the true row count.
    const merged: BulkDeactivateSummary = {
      totalRows: rawRows.length,
      deactivated: summary.deactivated,
      skipped: summary.skipped,
      errors: [...preErrors, ...summary.errors].sort((a, b) => a.rowNumber - b.rowNumber),
    }

    revalidatePath('/vendors')
    return { success: true, summary: merged }
  } catch (err) {
    if (
      err instanceof NotFoundError ||
      err instanceof ConflictError ||
      err instanceof ValidationError
    ) {
      return { success: false, error: err.message }
    }
    console.error('[bulkDeactivateVendors]', err)
    throw err
  }
}
