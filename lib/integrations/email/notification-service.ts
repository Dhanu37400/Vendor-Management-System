import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { notificationRepository } from '@/lib/repositories/notification.repository'
import {
  buildWorkflowEmail,
  buildVendorInvitationEmail,
  buildVendorSubmittedEmail,
  type WorkflowNotificationType,
} from './notification-content'

type Tx = Prisma.TransactionClient

// Minimal shape of an ApprovalStep needed to resolve recipients — lets callers pass either
// a freshly-created step or one loaded with the workflow.
export interface StepForNotification {
  stepName: string
  assignedToRoleId: string
  assignedToUserId: string | null
}

interface WorkflowForNotification {
  id: string
  entityType: string
  entityId: string
  createdBy: string
}

function baseUrl(): string {
  return (process.env.NEXTAUTH_URL || '').replace(/\/$/, '')
}

// Approvers act on the shared approvals queue.
function approvalsUrl(): string {
  return `${baseUrl()}/approvals`
}

// Initiators are linked to the underlying entity. Only VENDOR_REGISTRATION workflows are
// configured in this system.
function entityUrl(entityType: string, entityId: string): string {
  if (entityType === 'VENDOR_REGISTRATION') {
    return `${baseUrl()}/vendors/${entityId}`
  }
  return `${baseUrl()}/approvals/status`
}

// Human-readable label for the workflow's entity, read inside the caller's tx so it
// reflects just-written state. Only VENDOR_REGISTRATION workflows are configured.
async function resolveEntityLabel(
  entityType: string,
  entityId: string,
  tx: Tx,
): Promise<string> {
  if (entityType === 'VENDOR_REGISTRATION') {
    const vendor = await tx.vendor.findUnique({
      where: { id: entityId },
      select: { businessName: true },
    })
    return vendor?.businessName ?? entityId
  }
  return entityId
}

// Resolve the email addresses an approval step should notify:
//   - user-assigned step  -> that user's email
//   - role-based step      -> the role's group alias if set, else every active member
async function resolveStepRecipients(step: StepForNotification, tx: Tx): Promise<string[]> {
  if (step.assignedToUserId) {
    const user = await tx.user.findUnique({
      where: { id: step.assignedToUserId },
      select: { email: true },
    })
    return user?.email ? [user.email] : []
  }

  const role = await tx.role.findUnique({
    where: { id: step.assignedToRoleId },
    select: { groupAliasEmail: true },
  })
  if (role?.groupAliasEmail) {
    return [role.groupAliasEmail]
  }

  // No alias configured: fall back to every active member so the notification is never
  // silently dropped.
  const members = await tx.user.findMany({
    where: { roleId: step.assignedToRoleId, isActive: true },
    select: { email: true },
  })
  return members.map(m => m.email).filter(Boolean)
}

function buildRows(
  recipients: string[],
  type: WorkflowNotificationType,
  workflow: WorkflowForNotification,
  built: { subject: string; text: string; html: string },
): Prisma.NotificationOutboxCreateManyInput[] {
  // De-dupe recipients so an address that holds a role and is also alias-listed isn't
  // emailed twice for the same event.
  const unique = Array.from(new Set(recipients))
  return unique.map(recipient => ({
    type,
    workflowId: workflow.id,
    entityType: workflow.entityType,
    entityId: workflow.entityId,
    recipient,
    subject: built.subject,
    textBody: built.text,
    htmlBody: built.html,
    createdBy: workflow.createdBy,
  }))
}

/**
 * Enqueue a STEP_ASSIGNED notification for an approval step that has just become current.
 * Inserts one NotificationOutbox row per recipient inside the caller's transaction, so the
 * notification commits atomically with the state change that activated the step.
 */
export async function enqueueStepAssignedNotification(
  tx: Tx,
  params: { workflow: WorkflowForNotification; step: StepForNotification },
): Promise<void> {
  const recipients = await resolveStepRecipients(params.step, tx)
  if (recipients.length === 0) return

  const label = await resolveEntityLabel(
    params.workflow.entityType,
    params.workflow.entityId,
    tx,
  )

  const built = buildWorkflowEmail('STEP_ASSIGNED', {
    entityType: params.workflow.entityType,
    entityLabel: label,
    stepName: params.step.stepName,
    actionUrl: approvalsUrl(),
  })

  await notificationRepository.createMany(
    buildRows(recipients, 'STEP_ASSIGNED', params.workflow, built),
    tx,
  )
}

/**
 * Enqueue a WORKFLOW_COMPLETED or WORKFLOW_REJECTED notification to the workflow initiator,
 * inside the caller's transaction.
 */
export async function enqueueWorkflowOutcomeNotification(
  tx: Tx,
  params: {
    workflow: WorkflowForNotification
    type: 'WORKFLOW_COMPLETED' | 'WORKFLOW_REJECTED'
    comments?: string
  },
): Promise<void> {
  const initiator = await tx.user.findUnique({
    where: { id: params.workflow.createdBy },
    select: { email: true },
  })
  if (!initiator?.email) return

  const label = await resolveEntityLabel(
    params.workflow.entityType,
    params.workflow.entityId,
    tx,
  )

  const built = buildWorkflowEmail(params.type, {
    entityType: params.workflow.entityType,
    entityLabel: label,
    comments: params.comments,
    actionUrl: entityUrl(params.workflow.entityType, params.workflow.entityId),
  })

  await notificationRepository.createMany(
    buildRows([initiator.email], params.type, params.workflow, built),
    tx,
  )
}

/**
 * Enqueue a vendor self-registration invitation email, inside the caller's transaction, so
 * delivery survives SMTP outages and app restarts (the poller retries with backoff). Replaces
 * the previous best-effort inline send in vendor.service.inviteFromGST.
 */
export async function enqueueVendorInvitationNotification(
  tx: Tx,
  params: {
    vendorId: string
    recipient: string
    businessName: string
    invitationUrl: string
    createdBy?: string
  },
): Promise<void> {
  const built = buildVendorInvitationEmail({
    businessName: params.businessName,
    invitationUrl: params.invitationUrl,
  })

  await notificationRepository.createMany(
    [
      {
        type: 'VENDOR_INVITATION',
        workflowId: null,
        entityType: 'VENDOR',
        entityId: params.vendorId,
        recipient: params.recipient,
        subject: built.subject,
        textBody: built.text,
        htmlBody: built.html,
        createdBy: params.createdBy ?? null,
      },
    ],
    tx,
  )
}

/**
 * Enqueue a notification to the initiator (the employee who invited the vendor) that the
 * vendor has completed self-registration and is awaiting review. Inside the caller's tx so it
 * commits atomically with the submission and is delivered reliably by the poller. No-ops if
 * the initiator can't be resolved to an email.
 */
export async function enqueueVendorSubmittedNotification(
  tx: Tx,
  params: {
    vendorId: string
    initiatorUserId: string
    businessName: string
    reviewUrl: string
    createdBy?: string
  },
): Promise<void> {
  const initiator = await tx.user.findUnique({
    where: { id: params.initiatorUserId },
    select: { email: true },
  })
  if (!initiator?.email) return

  const built = buildVendorSubmittedEmail({
    businessName: params.businessName,
    reviewUrl: params.reviewUrl,
  })

  await notificationRepository.createMany(
    [
      {
        type: 'VENDOR_SUBMITTED',
        workflowId: null,
        entityType: 'VENDOR',
        entityId: params.vendorId,
        recipient: initiator.email,
        subject: built.subject,
        textBody: built.text,
        htmlBody: built.html,
        createdBy: params.createdBy ?? null,
      },
    ],
    tx,
  )
}
