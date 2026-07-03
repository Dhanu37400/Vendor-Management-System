export const APPROVAL_WORKFLOW_STATUS = {
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
} as const

export type ApprovalWorkflowStatus =
  (typeof APPROVAL_WORKFLOW_STATUS)[keyof typeof APPROVAL_WORKFLOW_STATUS]
