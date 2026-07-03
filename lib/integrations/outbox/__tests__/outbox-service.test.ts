import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/repositories/vendor.repository', () => ({
  vendorRepository: { findDetailById: vi.fn() },
}))

vi.mock('@/lib/repositories/outbox.repository', () => ({
  outboxRepository: {
    createEvent: vi.fn(),
    createDeliveries: vi.fn(),
  },
}))

vi.mock('@/lib/integrations/outbox/subscribers', () => ({
  subscribersForEvent: vi.fn(),
}))

import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { outboxRepository } from '@/lib/repositories/outbox.repository'
import { subscribersForEvent } from '@/lib/integrations/outbox/subscribers'
import { enqueueVendorEvent } from '@/lib/integrations/outbox/outbox-service'
import { NotFoundError } from '@/lib/services/errors'

const vendorRepo = vendorRepository as unknown as { findDetailById: ReturnType<typeof vi.fn> }
const repo = outboxRepository as unknown as {
  createEvent: ReturnType<typeof vi.fn>
  createDeliveries: ReturnType<typeof vi.fn>
}
const mockedSubscribersForEvent = subscribersForEvent as unknown as ReturnType<typeof vi.fn>

const tx = {} as never
const actor = { userId: 'user_1' }

beforeEach(() => {
  vi.clearAllMocks()
  vendorRepo.findDetailById.mockResolvedValue({ id: 'vendor_1' })
  repo.createEvent.mockResolvedValue({ id: 'evt_1' })
})

describe('enqueueVendorEvent', () => {
  it('creates delivery rows only for subscribers targeting the event type', async () => {
    mockedSubscribersForEvent.mockReturnValue([
      { name: 'ORACLE_ERP', enabled: true, events: ['VENDOR_CREATED'], send: vi.fn() },
    ])

    await enqueueVendorEvent('VENDOR_CREATED', 'vendor_1', actor, tx)

    expect(mockedSubscribersForEvent).toHaveBeenCalledWith('VENDOR_CREATED')
    expect(repo.createDeliveries).toHaveBeenCalledWith('evt_1', ['ORACLE_ERP'], tx)
  })

  it('skips the event entirely when no subscriber targets the event type', async () => {
    mockedSubscribersForEvent.mockReturnValue([])

    await enqueueVendorEvent('VENDOR_UPDATED', 'vendor_1', actor, tx)

    expect(repo.createEvent).not.toHaveBeenCalled()
    expect(repo.createDeliveries).not.toHaveBeenCalled()
  })

  it('throws NotFoundError when the vendor snapshot is missing', async () => {
    vendorRepo.findDetailById.mockResolvedValue(null)

    await expect(enqueueVendorEvent('VENDOR_CREATED', 'gone', actor, tx)).rejects.toThrow(
      NotFoundError,
    )
  })
})
