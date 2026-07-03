import type { AuditLogListItem } from '@/lib/repositories/audit-log.repository'

export type { AuditLogListItem }

export type FilterMode = 'AND' | 'OR'

export const AuditStatus = {
  Success: 'Success',
  Failure: 'Failure',
} as const

export type AuditStatus = (typeof AuditStatus)[keyof typeof AuditStatus]

export const AuditAction = {
  BankValidationInitiated: 'BANK_VALIDATION_INITIATED',
  Create: 'CREATE',
  CreateChangeRequest: 'CREATE_CHANGE_REQUEST',
  UpdateChangeRequest: 'UPDATE_CHANGE_REQUEST',
  CreateWorkflowDefinition: 'CREATE_WORKFLOW_DEFINITION',
  UpdateWorkflowDefinition: 'UPDATE_WORKFLOW_DEFINITION',
  DeleteWorkflowDefinition: 'DELETE_WORKFLOW_DEFINITION',
  InviteVendor: 'INVITE_VENDOR',
  NotificationDelivered: 'NOTIFICATION_DELIVERED',
  NotificationFailed: 'NOTIFICATION_FAILED',
  OutboxDelivered: 'OUTBOX_DELIVERED',
  OutboxDeliveryFailed: 'OUTBOX_DELIVERY_FAILED',
  PermissionCheck: 'PERMISSION_CHECK',
  QueryClosed: 'QUERY_CLOSED',
  QueryCreated: 'QUERY_CREATED',
  QueryReplied: 'QUERY_REPLIED',
  QueryReopened: 'QUERY_REOPENED',
  Submit: 'SUBMIT',
  Update: 'UPDATE',
  Activate: 'ACTIVATE',
  Deactivate: 'DEACTIVATE',
  BulkDeactivate: 'BULK_DEACTIVATE',
  ReviewAndSubmit: 'REVIEW_AND_SUBMIT',
  SelfRegister: 'SELF_REGISTER',
  UpdateRolePermissions: 'UPDATE_ROLE_PERMISSIONS',
  Verify: 'VERIFY',
  VerificationStatus: 'VERIFICATION_STATUS',
  View: 'VIEW',
  WorkflowCompleted: 'WORKFLOW_COMPLETED',
  WorkflowInitiated: 'WORKFLOW_INITIATED',
  WorkflowStepApproved: 'WORKFLOW_STEP_APPROVED',
  WorkflowStepRejected: 'WORKFLOW_STEP_REJECTED',
} as const

export type AuditActionType = (typeof AuditAction)[keyof typeof AuditAction]

export const AUDIT_ACTION_TYPES = Object.values(AuditAction)

export const AuditEntity = {
  ApprovalStep: 'ApprovalStep',
  ChangeRequest: 'ChangeRequest',
  GstSearch: 'GST_SEARCH',
  GstVerify: 'GST_VERIFY',
  Invoice: 'INVOICE',
  MsmeVerify: 'MSME_VERIFY',
  NotificationOutbox: 'NotificationOutbox',
  OutboxDelivery: 'OutboxDelivery',
  Permission: 'Permission',
  Role: 'Role',
  User: 'User',
  Vendor: 'VENDOR',
  VendorDocument: 'VENDOR_DOCUMENT',
  VendorRegistration: 'VENDOR_REGISTRATION',
  VendorBankAccount: 'VendorBankAccount',
  VendorQuery: 'VendorQuery',
  WorkflowDefinition: 'WorkflowDefinition',
} as const

export type AuditEntityType = (typeof AuditEntity)[keyof typeof AuditEntity]

export const AUDIT_ENTITY_TYPES = Object.values(AuditEntity)

export interface AuditLogListFilters {
  userId?: string
  actionType?: string
  entityType?: string
  entityId?: string
  status?: AuditStatus
  dateFrom?: Date
  dateTo?: Date
  mode: FilterMode
}

export interface ListAuditLogsQuery extends AuditLogListFilters {
  page: number
  pageSize: number
}

export interface AuditLogListResult {
  logs: AuditLogListItem[]
  total: number
  totalPages: number
  currentPage: number
  pageSize: number
}
