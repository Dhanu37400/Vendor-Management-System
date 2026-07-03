import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

type Tx = Prisma.TransactionClient

export const NOTIFICATION_STATUS = {
  PENDING: 'PENDING',
  SENDING: 'SENDING',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
} as const

export const notificationRepository = {
  // Enqueue one row per recipient. Pass the caller's `tx` so the rows commit atomically
  // with the workflow state change that triggers them (transactional outbox).
  createMany: (
    rows: Prisma.NotificationOutboxCreateManyInput[],
    tx?: Tx,
  ) => (tx ?? prisma).notificationOutbox.createMany({ data: rows }),

  findById: (id: string) =>
    prisma.notificationOutbox.findUnique({ where: { id } }),

  // Atomically claim a batch of due notifications by flipping PENDING -> SENDING and
  // bumping attempts, using FOR UPDATE SKIP LOCKED so multiple app instances never grab
  // the same row. Returns the claimed ids.
  claimBatch: async (batchSize: number): Promise<string[]> => {
    const rows = await prisma.$queryRaw<Array<{ id: string }>>`
      UPDATE notification_outbox
      SET status = 'SENDING', attempts = attempts + 1, updated_at = now()
      WHERE id IN (
        SELECT id FROM notification_outbox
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
    prisma.notificationOutbox.update({
      where: { id },
      data: {
        status: NOTIFICATION_STATUS.DELIVERED,
        deliveredAt: new Date(),
        lastError: null,
      },
    }),

  reschedule: (
    id: string,
    data: { nextAttemptAt: Date; lastError: string },
  ) =>
    prisma.notificationOutbox.update({
      where: { id },
      data: {
        status: NOTIFICATION_STATUS.PENDING,
        nextAttemptAt: data.nextAttemptAt,
        lastError: data.lastError,
      },
    }),

  markFailed: (id: string, lastError: string) =>
    prisma.notificationOutbox.update({
      where: { id },
      data: { status: NOTIFICATION_STATUS.FAILED, lastError },
    }),

  // Recover notifications stuck in SENDING (e.g. process crashed mid-send) by returning
  // them to PENDING once they're older than the given TTL.
  reapStuckSending: (olderThanMs: number) =>
    prisma.notificationOutbox.updateMany({
      where: {
        status: NOTIFICATION_STATUS.SENDING,
        updatedAt: { lt: new Date(Date.now() - olderThanMs) },
      },
      data: { status: NOTIFICATION_STATUS.PENDING },
    }),
}
