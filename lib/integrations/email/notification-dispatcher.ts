import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { notificationRepository } from '@/lib/repositories/notification.repository'
import { sendEmail } from './email-service'

export interface DispatchSummary {
  reaped: number
  claimed: number
  delivered: number
  retried: number
  failed: number
}

const BATCH_SIZE = Number(process.env.NOTIFICATION_POLL_BATCH_SIZE || 100)
// Notifications stuck in SENDING longer than this (process crashed mid-send) are reclaimed.
const STUCK_SENDING_TTL_MS = 5 * 60 * 1000
const MAX_BACKOFF_SECONDS = 3600

function backoffSeconds(attempts: number): number {
  return Math.min(2 ** attempts, MAX_BACKOFF_SECONDS)
}

// Deliver one claimed notification. On success -> DELIVERED. On failure -> exponential-backoff
// reschedule, or dead-letter (FAILED) once maxAttempts is exhausted.
async function deliverOne(id: string): Promise<'delivered' | 'retried' | 'failed'> {
  const row = await notificationRepository.findById(id)
  if (!row) return 'failed'

  try {
    await sendEmail({
      to: row.recipient,
      subject: row.subject,
      text: row.textBody,
      html: row.htmlBody,
    })

    await notificationRepository.markDelivered(row.id)
    await logAudit({
      userId: row.createdBy,
      action: AuditAction.NotificationDelivered,
      entityType: AuditEntity.NotificationOutbox,
      entityId: row.id,
      status: AuditStatus.Success,
      metadata: {
        type: row.type,
        recipient: row.recipient,
        workflowId: row.workflowId,
        entityType: row.entityType,
        entityId: row.entityId,
        attempts: row.attempts,
      },
    })
    return 'delivered'
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)

    if (row.attempts >= row.maxAttempts) {
      await notificationRepository.markFailed(row.id, error)
      await logAudit({
        userId: row.createdBy,
        action: AuditAction.NotificationFailed,
        entityType: AuditEntity.NotificationOutbox,
        entityId: row.id,
        status: AuditStatus.Failure,
        metadata: {
          type: row.type,
          recipient: row.recipient,
          workflowId: row.workflowId,
          attempts: row.attempts,
          error,
        },
      })
      return 'failed'
    }

    const nextAttemptAt = new Date(Date.now() + backoffSeconds(row.attempts) * 1000)
    await notificationRepository.reschedule(row.id, { nextAttemptAt, lastError: error })
    return 'retried'
  }
}

export async function dispatchPendingNotifications(): Promise<DispatchSummary> {
  const summary: DispatchSummary = {
    reaped: 0,
    claimed: 0,
    delivered: 0,
    retried: 0,
    failed: 0,
  }

  const reaped = await notificationRepository.reapStuckSending(STUCK_SENDING_TTL_MS)
  summary.reaped = reaped.count

  const claimedIds = await notificationRepository.claimBatch(BATCH_SIZE)
  summary.claimed = claimedIds.length

  for (const id of claimedIds) {
    try {
      const outcome = await deliverOne(id)
      summary[outcome]++
    } catch (err) {
      // deliverOne handles its own failures; this guards against unexpected throws
      // (e.g. DB hiccup) so one bad row doesn't abort the whole batch.
      summary.failed++
      console.error(`[notification-dispatcher] notification=${id} unexpected error:`, err)
    }
  }

  return summary
}
