import { describe, it, expect, vi, beforeEach } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  vendorQuery: {
    findUnique: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  vendorQueryMessage: {
    create: vi.fn(),
  },
  vendor: {
    findUnique: vi.fn(),
  },
  $transaction: vi.fn((arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof prismaMock) => unknown)(prismaMock)
    }
    return Promise.all(arg as Promise<unknown>[])
  }),
}))

const authMock = vi.hoisted(() => vi.fn())
const hasPermissionMock = vi.hoisted(() => vi.fn())
const logAuditMock = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('@/lib/db', () => ({ prisma: prismaMock }))
vi.mock('@/lib/auth/auth', () => ({ auth: authMock }))
vi.mock('@/lib/auth/rbac', () => ({ hasPermission: hasPermissionMock }))
vi.mock('@/lib/audit', () => ({ logAudit: logAuditMock }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import {
  closeQuery,
  reopenQuery,
  replyToQuery,
  createQuery,
} from '@/app/_actions/queries'

beforeEach(() => {
  vi.clearAllMocks()
  hasPermissionMock.mockResolvedValue(true)
})

describe('closeQuery — ownership check', () => {
  it('returns Forbidden when session.user.id !== query.createdBy', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-other' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      status: 'OPEN',
    })

    const result = await closeQuery({ queryId: 'q1' })

    expect(result).toEqual({ ok: false, error: 'Forbidden' })
    expect(prismaMock.vendorQuery.update).not.toHaveBeenCalled()
    expect(logAuditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'QUERY_CLOSED', status: 'Failure' })
    )
  })

  it('succeeds when session.user.id === query.createdBy', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-creator' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      status: 'OPEN',
    })
    prismaMock.vendorQuery.update.mockResolvedValue({})

    const result = await closeQuery({ queryId: 'q1' })

    expect(result).toEqual({ ok: true })
    expect(prismaMock.vendorQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'q1' },
        data: expect.objectContaining({
          status: 'CLOSED',
          closedBy: 'user-creator',
        }),
      })
    )
  })

  it('returns permission error when QUERIES_CLOSE is missing', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-creator' } })
    hasPermissionMock.mockResolvedValueOnce(false)

    const result = await closeQuery({ queryId: 'q1' })

    expect(result.ok).toBe(false)
    expect(prismaMock.vendorQuery.findUnique).not.toHaveBeenCalled()
  })
})

describe('reopenQuery', () => {
  it('requires status === RESPONDED', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-creator' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      status: 'OPEN',
    })

    const result = await reopenQuery({
      queryId: 'q1',
      body: 'Need more details please',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/responded/i)
    }
  })

  it('forbids non-creators even when status is RESPONDED', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-other' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      status: 'RESPONDED',
    })

    const result = await reopenQuery({
      queryId: 'q1',
      body: 'Need more details please',
    })
    expect(result).toEqual({ ok: false, error: 'Forbidden' })
  })
})

describe('replyToQuery', () => {
  it('flips status to RESPONDED for the recipient', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-recipient' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      raisedToId: 'user-recipient',
      status: 'OPEN',
    })

    const result = await replyToQuery({ queryId: 'q1', body: 'Here is the info' })
    expect(result).toEqual({ ok: true, newStatus: 'RESPONDED' })
  })

  it('keeps status OPEN when the creator replies again', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-creator' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      raisedToId: 'user-recipient',
      status: 'RESPONDED',
    })

    const result = await replyToQuery({ queryId: 'q1', body: 'Still need clarification' })
    expect(result).toEqual({ ok: true, newStatus: 'OPEN' })
  })

  it('forbids strangers (not creator nor recipient)', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-stranger' } })
    prismaMock.vendorQuery.findUnique.mockResolvedValue({
      id: 'q1',
      vendorId: 'v1',
      createdBy: 'user-creator',
      raisedToId: 'user-recipient',
      status: 'OPEN',
    })

    const result = await replyToQuery({ queryId: 'q1', body: 'Hello' })
    expect(result).toEqual({ ok: false, error: 'Forbidden' })
  })
})

describe('createQuery', () => {
  it('refuses when the vendor does not exist', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-ice' } })
    prismaMock.vendor.findUnique.mockResolvedValue(null)

    const result = await createQuery({
      vendorId: 'missing',
      subject: 'Subject',
      category: 'OTHER',
      body: 'Some clarification needed',
      priority: 'NORMAL',
    })

    expect(result).toEqual({ ok: false, error: 'Vendor not found' })
  })

  it('refuses when ICE tries to query a vendor they initiated', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-ice' } })
    prismaMock.vendor.findUnique.mockResolvedValue({ id: 'v1', initiatorId: 'user-ice' })

    const result = await createQuery({
      vendorId: 'v1',
      subject: 'Subject',
      category: 'OTHER',
      body: 'Some clarification needed',
      priority: 'NORMAL',
    })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/cannot raise/i)
  })

  it('reads initiatorId directly off the vendor row', async () => {
    authMock.mockResolvedValue({ user: { id: 'user-ice' } })
    prismaMock.vendor.findUnique.mockResolvedValue({
      id: 'v1',
      initiatorId: 'user-initiator',
    })
    prismaMock.vendorQuery.create.mockResolvedValue({ id: 'q-new' })
    prismaMock.vendorQueryMessage.create.mockResolvedValue({})

    const result = await createQuery({
      vendorId: 'v1',
      subject: 'Subject ok',
      category: 'OTHER',
      body: 'Some clarification needed for the bank account',
      priority: 'NORMAL',
    })

    expect(result.ok).toBe(true)
    expect(prismaMock.vendor.findUnique).toHaveBeenCalledWith({
      where: { id: 'v1' },
      select: { id: true, initiatorId: true },
    })
  })
})
