export const VENDOR_INVITATION_STATUS = {
  PENDING: 'Pending',
  COMPLETED: 'Completed',
} as const

export type VendorInvitationStatus =
  (typeof VENDOR_INVITATION_STATUS)[keyof typeof VENDOR_INVITATION_STATUS]
