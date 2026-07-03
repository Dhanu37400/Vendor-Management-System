export const VENDOR_STATUS = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PENDING_REVIEW: 'Pending Review',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  REJECTED: 'Rejected',
} as const

export type VendorStatus = (typeof VENDOR_STATUS)[keyof typeof VENDOR_STATUS]
