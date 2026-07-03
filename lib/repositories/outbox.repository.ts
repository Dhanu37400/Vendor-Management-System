import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

type Tx = Prisma.TransactionClient

export const OUTBOX_DELIVERY_STATUS = {
  PENDING: 'PENDING',
  SENDING: 'SENDING',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
} as const

export const outboxRepository = {
  createEvent: (
    data: Prisma.OutboxEventUncheckedCreateInput,
    tx?: Tx,
  ) => (tx ?? prisma).outboxEvent.create({ data }),

  createDeliveries: (
    eventId: string,
    subscribers: string[],
    tx?: Tx,
  ) =>
    (tx ?? prisma).outboxDelivery.createMany({
      data: subscribers.map(subscriber => ({ eventId, subscriber })),
    }),

  findByIdWithEvent: (id: string) =>
    prisma.outboxDelivery.findUnique({
      where: { id },
      include: { event: true },
    }),

  // Atomically claim a batch of due deliveries by flipping PENDING -> SENDING and
  // bumping attempts, using FOR UPDATE SKIP LOCKED so multiple app instances never
  // grab the same row. Returns the claimed delivery ids.
  claimBatch: async (batchSize: number): Promise<string[]> => {
    const rows = await prisma.$queryRaw<Array<{ id: string }>>`
      UPDATE outbox_deliveries
      SET status = 'SENDING', attempts = attempts + 1, updated_at = now()
      WHERE id IN (
        SELECT id FROM outbox_deliveries
        WHERE status = 'PENDING' AND next_attempt_at <= now()
        ORDER BY next_attempt_at ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id
    `
    return rows.map(r => r.id)
  },

  markDelivered: (id: string) =>
    prisma.outboxDelivery.update({
      where: { id },
      data: {
        status: OUTBOX_DELIVERY_STATUS.DELIVERED,
        deliveredAt: new Date(),
        lastError: null,
      },
    }),

  reschedule: (
    id: string,
    data: { nextAttemptAt: Date; lastError: string },
  ) =>
    prisma.outboxDelivery.update({
      where: { id },
      data: {
        status: OUTBOX_DELIVERY_STATUS.PENDING,
        nextAttemptAt: data.nextAttemptAt,
        lastError: data.lastError,
      },
    }),

  markFailed: (id: string, lastError: string) =>
    prisma.outboxDelivery.update({
      where: { id },
      data: { status: OUTBOX_DELIVERY_STATUS.FAILED, lastError },
    }),

  // Recover deliveries stuck in SENDING (e.g. process crashed mid-send) by returning
  // them to PENDING once they're older than the given TTL.
  reapStuckSending: (olderThanMs: number) =>
    prisma.outboxDelivery.updateMany({
      where: {
        status: OUTBOX_DELIVERY_STATUS.SENDING,
        updatedAt: { lt: new Date(Date.now() - olderThanMs) },
      },
      data: { status: OUTBOX_DELIVERY_STATUS.PENDING },
    }),
}
