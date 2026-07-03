export const APPROVAL_STEP_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const

export type ApprovalStepStatus =
  (typeof APPROVAL_STEP_STATUS)[keyof typeof APPROVAL_STEP_STATUS]
