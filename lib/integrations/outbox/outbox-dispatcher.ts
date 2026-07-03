import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { outboxRepository } from '@/lib/repositories/outbox.repository'
import { getSubscriber } from '@/lib/integrations/outbox/subscribers'
import type { VendorEventPayload } from '@/lib/integrations/outbox/subscribers/types'

export interface DispatchSummary {
  reaped: number
  claimed: number
  delivered: number
  retried: number
  failed: number
}

const BATCH_SIZE = Number(process.env.OUTBOX_POLL_BATCH_SIZE || 100)
// Deliveries stuck in SENDING longer than this (process crashed mid-send) are reclaimed.
const STUCK_SENDING_TTL_MS = 5 * 60 * 1000
const MAX_BACKOFF_SECONDS = 3600

function backoffSeconds(attempts: number): number {
  return Math.min(2 ** attempts, MAX_BACKOFF_SECONDS)
}

// Deliver one claimed delivery. On success -> DELIVERED. On failure -> exponential-backoff
// reschedule, or dead-letter (FAILED) once maxAttempts is exhausted. Returns the outcome
// so the caller can tally the summary.
async function deliverOne(deliveryId: string): Promise<'delivered' | 'retried' | 'failed'> {
  const delivery = await outboxRepository.findByIdWithEvent(deliveryId)
  if (!delivery) return 'failed'

  const subscriber = getSubscriber(delivery.subscriber)

  try {
    if (!subscriber) {
      throw new Error(`Unknown subscriber: ${delivery.subscriber}`)
    }

    const payload = delivery.event.payload as unknown as VendorEventPayload
    await subscriber.send(payload, { idempotencyKey: delivery.id })

    await outboxRepository.markDelivered(delivery.id)
    await logAudit({
      userId: delivery.event.createdBy,
      action: AuditAction.OutboxDelivered,
      entityType: AuditEntity.OutboxDelivery,
      entityId: delivery.id,
      status: AuditStatus.Success,
      metadata: {
        subscriber: delivery.subscriber,
        eventId: delivery.eventId,
        eventType: delivery.event.eventType,
        vendorId: delivery.event.entityId,
        attempts: delivery.attempts,
      },
    })
    return 'delivered'
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)

    if (delivery.attempts >= delivery.maxAttempts) {
      await outboxRepository.markFailed(delivery.id, error)
      await logAudit({
        userId: delivery.event.createdBy,
        action: AuditAction.OutboxDeliveryFailed,
        entityType: AuditEntity.OutboxDelivery,
        entityId: delivery.id,
        status: AuditStatus.Failure,
        metadata: {
          subscriber: delivery.subscriber,
          eventId: delivery.eventId,
          attempts: delivery.attempts,
          error,
        },
      })
      return 'failed'
    }

    const nextAttemptAt = new Date(Date.now() + backoffSeconds(delivery.attempts) * 1000)
    await outboxRepository.reschedule(delivery.id, { nextAttemptAt, lastError: error })
    return 'retried'
  }
}

export async function dispatchPendingDeliveries(): Promise<DispatchSummary> {
  const summary: DispatchSummary = {
    reaped: 0,
    claimed: 0,
    delivered: 0,
    retried: 0,
    failed: 0,
  }

  const reaped = await outboxRepository.reapStuckSending(STUCK_SENDING_TTL_MS)
  summary.reaped = reaped.count

  const claimedIds = await outboxRepository.claimBatch(BATCH_SIZE)
  summary.claimed = claimedIds.length

  for (const id of claimedIds) {
    try {
      const outcome = await deliverOne(id)
      summary[outcome]++
    } catch (err) {
      // deliverOne handles its own failures; this guards against unexpected throws
      // (e.g. DB hiccup) so one bad row doesn't abort the whole batch.
      summary.failed++
      console.error(`[outbox-dispatcher] delivery=${id} unexpected error:`, err)
    }
  }

  return summary
}
