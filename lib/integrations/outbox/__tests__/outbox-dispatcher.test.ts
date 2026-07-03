import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/repositories/outbox.repository', () => ({
  OUTBOX_DELIVERY_STATUS: {
    PENDING: 'PENDING',
    SENDING: 'SENDING',
    DELIVERED: 'DELIVERED',
    FAILED: 'FAILED',
  },
  outboxRepository: {
    reapStuckSending: vi.fn(),
    claimBatch: vi.fn(),
    findByIdWithEvent: vi.fn(),
    markDelivered: vi.fn(),
    reschedule: vi.fn(),
    markFailed: vi.fn(),
  },
}))

vi.mock('@/lib/integrations/outbox/subscribers', () => ({
  getSubscriber: vi.fn(),
}))

vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))

import { outboxRepository } from '@/lib/repositories/outbox.repository'
import { getSubscriber } from '@/lib/integrations/outbox/subscribers'
import { dispatchPendingDeliveries } from '@/lib/integrations/outbox/outbox-dispatcher'

const repo = outboxRepository as unknown as {
  reapStuckSending: ReturnType<typeof vi.fn>
  claimBatch: ReturnType<typeof vi.fn>
  findByIdWithEvent: ReturnType<typeof vi.fn>
  markDelivered: ReturnType<typeof vi.fn>
  reschedule: ReturnType<typeof vi.fn>
  markFailed: ReturnType<typeof vi.fn>
}
const mockedGetSubscriber = getSubscriber as unknown as ReturnType<typeof vi.fn>

function delivery(overrides: Record<string, unknown> = {}) {
  return {
    id: 'del_1',
    eventId: 'evt_1',
    subscriber: 'ORACLE_ERP',
    status: 'SENDING',
    attempts: 1,
    maxAttempts: 8,
    event: {
      id: 'evt_1',
      eventType: 'VENDOR_CREATED',
      entityId: 'vendor_1',
      payload: { eventType: 'VENDOR_CREATED', entityType: 'VENDOR', entityId: 'vendor_1', vendor: {} },
    },
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  repo.reapStuckSending.mockResolvedValue({ count: 0 })
})

describe('dispatchPendingDeliveries', () => {
  it('marks a delivery DELIVERED when the subscriber send succeeds', async () => {
    repo.claimBatch.mockResolvedValue(['del_1'])
    repo.findByIdWithEvent.mockResolvedValue(delivery())
    const send = vi.fn().mockResolvedValue(undefined)
    mockedGetSubscriber.mockReturnValue({ name: 'ORACLE_ERP', enabled: true, send })

    const summary = await dispatchPendingDeliveries()

    expect(send).toHaveBeenCalledWith(expect.any(Object), { idempotencyKey: 'del_1' })
    expect(repo.markDelivered).toHaveBeenCalledWith('del_1')
    expect(repo.reschedule).not.toHaveBeenCalled()
    expect(summary).toMatchObject({ claimed: 1, delivered: 1, retried: 0, failed: 0 })
  })

  it('reschedules with exponential backoff when send fails below maxAttempts', async () => {
    repo.claimBatch.mockResolvedValue(['del_1'])
    repo.findByIdWithEvent.mockResolvedValue(delivery({ attempts: 3, maxAttempts: 8 }))
    mockedGetSubscriber.mockReturnValue({
      name: 'ORACLE_ERP',
      enabled: true,
      send: vi.fn().mockRejectedValue(new Error('503 upstream down')),
    })

    const summary = await dispatchPendingDeliveries()

    expect(repo.markDelivered).not.toHaveBeenCalled()
    expect(repo.markFailed).not.toHaveBeenCalled()
    expect(repo.reschedule).toHaveBeenCalledTimes(1)
    const [, arg] = repo.reschedule.mock.calls[0]
    expect(arg.lastError).toContain('503 upstream down')
    expect(arg.nextAttemptAt).toBeInstanceOf(Date)
    // attempts=3 -> 2^3 = 8s backoff
    const deltaMs = arg.nextAttemptAt.getTime() - Date.now()
    expect(deltaMs).toBeGreaterThan(6_000)
    expect(deltaMs).toBeLessThanOrEqual(8_000)
    expect(summary).toMatchObject({ retried: 1, delivered: 0, failed: 0 })
  })

  it('dead-letters (FAILED) once attempts reach maxAttempts', async () => {
    repo.claimBatch.mockResolvedValue(['del_1'])
    repo.findByIdWithEvent.mockResolvedValue(delivery({ attempts: 8, maxAttempts: 8 }))
    mockedGetSubscriber.mockReturnValue({
      name: 'ORACLE_ERP',
      enabled: true,
      send: vi.fn().mockRejectedValue(new Error('still failing')),
    })

    const summary = await dispatchPendingDeliveries()

    expect(repo.markFailed).toHaveBeenCalledWith('del_1', expect.stringContaining('still failing'))
    expect(repo.reschedule).not.toHaveBeenCalled()
    expect(summary).toMatchObject({ failed: 1, delivered: 0, retried: 0 })
  })

  it('treats an unknown subscriber as a delivery failure (reschedule)', async () => {
    repo.claimBatch.mockResolvedValue(['del_1'])
    repo.findByIdWithEvent.mockResolvedValue(delivery({ subscriber: 'GONE', attempts: 1 }))
    mockedGetSubscriber.mockReturnValue(undefined)

    const summary = await dispatchPendingDeliveries()

    expect(repo.reschedule).toHaveBeenCalledTimes(1)
    expect(summary).toMatchObject({ retried: 1 })
  })

  it('reports reaped stuck-SENDING rows in the summary', async () => {
    repo.reapStuckSending.mockResolvedValue({ count: 2 })
    repo.claimBatch.mockResolvedValue([])

    const summary = await dispatchPendingDeliveries()

    expect(summary).toMatchObject({ reaped: 2, claimed: 0 })
  })
})
