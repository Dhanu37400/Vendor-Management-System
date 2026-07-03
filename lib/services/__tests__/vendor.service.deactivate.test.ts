import { describe, it, expect, vi, beforeEach } from 'vitest'

// NB: `server-only` is aliased to an empty stub in vitest.config.ts.

vi.mock('@/lib/db', () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: unknown) => unknown) => cb({})),
  },
}))

vi.mock('@/lib/repositories/vendor.repository', () => ({
  vendorRepository: {
    findManyByPanAndCodes: vi.fn(),
    updateCore: vi.fn(),
  },
}))

vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('@/lib/workflow/workflow-engine', () => ({ initiateWorkflow: vi.fn() }))
vi.mock('@/lib/services/pan-entity.service', () => ({
  panEntityService: { findOrCreate: vi.fn() },
}))

import { vendorService } from '@/lib/services/vendor.service'
import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import type { BulkDeactivateRow } from '@/lib/dto/vendor-bulk-deactivation.dto'

const mockRepo = vendorRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const actor = { userId: 'u_actor' }

function row(overrides: Partial<BulkDeactivateRow> = {}): BulkDeactivateRow {
  return {
    rowNumber: 2,
    panNumber: 'AABCT9205K',
    vendorCode: 'ORC-001',
    vendorName: 'Acme',
    ...overrides,
  }
}

function vendor(overrides: Record<string, unknown> = {}) {
  return {
    id: 'v_1',
    panNumber: 'AABCT9205K',
    oracleVendorCode: 'ORC-001',
    status: VENDOR_STATUS.ACTIVE,
    businessName: 'Acme Corp',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('vendorService.deactivateFromRows', () => {
  it('deactivates a vendor matched on PAN + Vendor Code', async () => {
    mockRepo.findManyByPanAndCodes.mockResolvedValue([vendor()])
    mockRepo.updateCore.mockResolvedValue({})

    const summary = await vendorService.deactivateFromRows([row()], actor)

    expect(summary.deactivated).toHaveLength(1)
    expect(summary.deactivated[0]).toMatchObject({ vendorId: 'v_1', vendorCode: 'ORC-001' })
    expect(summary.skipped).toHaveLength(0)
    expect(summary.errors).toHaveLength(0)
    expect(mockRepo.updateCore).toHaveBeenCalledWith(
      'v_1',
      { status: VENDOR_STATUS.INACTIVE },
      expect.anything(),
    )
  })

  it('reports an error when no vendor matches the PAN + Vendor Code', async () => {
    mockRepo.findManyByPanAndCodes.mockResolvedValue([])

    const summary = await vendorService.deactivateFromRows([row()], actor)

    expect(summary.deactivated).toHaveLength(0)
    expect(summary.errors).toHaveLength(1)
    expect(summary.errors[0].reason).toMatch(/no vendor/i)
    expect(mockRepo.updateCore).not.toHaveBeenCalled()
  })

  it('does not match when PAN matches but Vendor Code differs', async () => {
    mockRepo.findManyByPanAndCodes.mockResolvedValue([
      vendor({ oracleVendorCode: 'ORC-999' }),
    ])

    const summary = await vendorService.deactivateFromRows([row()], actor)

    expect(summary.deactivated).toHaveLength(0)
    expect(summary.errors).toHaveLength(1)
  })

  it('skips a vendor that is already Inactive', async () => {
    mockRepo.findManyByPanAndCodes.mockResolvedValue([
      vendor({ status: VENDOR_STATUS.INACTIVE }),
    ])

    const summary = await vendorService.deactivateFromRows([row()], actor)

    expect(summary.skipped).toHaveLength(1)
    expect(summary.deactivated).toHaveLength(0)
    expect(mockRepo.updateCore).not.toHaveBeenCalled()
  })

  it('processes a mixed batch (deactivate + skip + error)', async () => {
    mockRepo.findManyByPanAndCodes.mockResolvedValue([
      vendor({ id: 'v_active', panNumber: 'PAN0000001', oracleVendorCode: 'C-1' }),
      vendor({ id: 'v_inactive', panNumber: 'PAN0000002', oracleVendorCode: 'C-2', status: VENDOR_STATUS.INACTIVE }),
    ])
    mockRepo.updateCore.mockResolvedValue({})

    const rows = [
      row({ rowNumber: 2, panNumber: 'PAN0000001', vendorCode: 'C-1' }),
      row({ rowNumber: 3, panNumber: 'PAN0000002', vendorCode: 'C-2' }),
      row({ rowNumber: 4, panNumber: 'PAN0000003', vendorCode: 'C-3' }),
    ]

    const summary = await vendorService.deactivateFromRows(rows, actor)

    expect(summary.totalRows).toBe(3)
    expect(summary.deactivated.map((d) => d.vendorId)).toEqual(['v_active'])
    expect(summary.skipped.map((s) => s.rowNumber)).toEqual([3])
    expect(summary.errors.map((e) => e.rowNumber)).toEqual([4])
    expect(mockRepo.updateCore).toHaveBeenCalledTimes(1)
  })

  it('returns an empty summary and skips DB work for no rows', async () => {
    const summary = await vendorService.deactivateFromRows([], actor)

    expect(summary).toEqual({ totalRows: 0, deactivated: [], skipped: [], errors: [] })
    expect(mockRepo.findManyByPanAndCodes).not.toHaveBeenCalled()
  })
})
