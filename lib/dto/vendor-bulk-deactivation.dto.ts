import 'server-only'

/** A single parsed row from the uploaded deactivation file. */
export type BulkDeactivateRow = {
  rowNumber: number
  panNumber: string
  vendorCode: string
  vendorName: string
}

/** A vendor that was transitioned to Inactive by this run. */
export type BulkDeactivatedVendor = {
  vendorId: string
  panNumber: string
  vendorCode: string
  businessName: string
}

/** A row that resolved to a vendor already Inactive (no change made). */
export type BulkSkippedVendor = {
  rowNumber: number
  panNumber: string
  vendorCode: string
  businessName: string
}

/** A row that could not be processed (no match / validation failure). */
export type BulkDeactivateError = {
  rowNumber: number
  panNumber: string
  vendorCode: string
  reason: string
}

export type BulkDeactivateSummary = {
  totalRows: number
  deactivated: BulkDeactivatedVendor[]
  skipped: BulkSkippedVendor[]
  errors: BulkDeactivateError[]
}
