import 'server-only'
import { Prisma } from '@prisma/client'
import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { outboxRepository } from '@/lib/repositories/outbox.repository'
import { subscribersForEvent } from '@/lib/integrations/outbox/subscribers'
import type { OutboxEventType, VendorEventPayload } from '@/lib/integrations/outbox/subscribers/types'
import type { ActorContext } from '@/lib/dto/vendor'
import { NotFoundError } from '@/lib/services/errors'

// Transactional outbox: record intent to publish a vendor event in the SAME transaction
// as the vendor state change, so the event can never be lost. Must be called with the
// caller's `tx` — the snapshot is read inside that transaction to reflect just-written
// state, and the event + per-subscriber deliveries commit atomically with it. The
// dispatcher (outbox-dispatcher.ts) handles actual HTTP delivery and audit logging.
export async function enqueueVendorEvent(
  eventType: OutboxEventType,
  vendorId: string,
  actor: ActorContext,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const vendor = await vendorRepository.findDetailById(vendorId, tx)
  if (!vendor) {
    throw new NotFoundError(`Vendor not found for outbox event: ${vendorId}`)
  }

  const subscribers = subscribersForEvent(eventType)
  if (subscribers.length === 0) return

  const payload: VendorEventPayload = {
    eventType,
    entityType: 'VENDOR',
    entityId: vendorId,
    vendor,
  }

  const event = await outboxRepository.createEvent(
    {
      eventType,
      entityType: 'VENDOR',
      entityId: vendorId,
      payload: payload as unknown as Prisma.InputJsonValue,
      createdBy: actor.userId,
    },
    tx,
  )

  await outboxRepository.createDeliveries(
    event.id,
    subscribers.map(s => s.name),
    tx,
  )
}
