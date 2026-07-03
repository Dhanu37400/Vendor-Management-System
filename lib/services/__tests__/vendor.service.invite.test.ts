import { describe, it, expect, vi, beforeEach } from 'vitest'

// NB: `server-only` is aliased to an empty stub in vitest.config.ts.

vi.mock('@/lib/db', () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: unknown) => unknown) => cb({})),
  },
}))

vi.mock('@/lib/repositories/vendor.repository', () => ({
  vendorRepository: {
    findByGstNumber: vi.fn(),
    createWithProfile: vi.fn(),
  },
}))

vi.mock('@/lib/repositories/user.repository', () => ({
  userRepository: { findByEmail: vi.fn() },
}))

vi.mock('@/lib/repositories/vendor-invitation.repository', () => ({
  vendorInvitationRepository: {
    findActivePendingByEmail: vi.fn(),
    createForVendor: vi.fn(),
  },
}))

vi.mock('@/lib/services/pan-entity.service', () => ({
  panEntityService: { findOrCreate: vi.fn() },
}))

vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('@/lib/workflow/workflow-engine', () => ({ initiateWorkflow: vi.fn() }))
vi.mock('@/lib/integrations/email/notification-service', () => ({
  enqueueVendorInvitationNotification: vi.fn(),
}))

import { vendorService } from '@/lib/services/vendor.service'
import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { userRepository } from '@/lib/repositories/user.repository'
import { vendorInvitationRepository } from '@/lib/repositories/vendor-invitation.repository'
import { panEntityService } from '@/lib/services/pan-entity.service'
import { logAudit } from '@/lib/audit'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { enqueueVendorInvitationNotification } from '@/lib/integrations/email/notification-service'
import { ConflictError } from '@/lib/services/errors'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import type { VendorInviteFromGSTDTO } from '@/lib/dto/vendor'

const mockVendorRepo = vendorRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockUserRepo = userRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockInviteRepo = vendorInvitationRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockPanEntity = panEntityService as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockAudit = logAudit as unknown as ReturnType<typeof vi.fn>
const mockInitiateWorkflow = initiateWorkflow as unknown as ReturnType<typeof vi.fn>
const mockEnqueueInvitation = enqueueVendorInvitationNotification as unknown as ReturnType<typeof vi.fn>

const actor = { userId: 'u_actor' }

function buildDto(overrides: Partial<VendorInviteFromGSTDTO> = {}): VendorInviteFromGSTDTO {
  return {
    invitationEmail: 'recipient@example.com',
    gstNumber: '27AABCT9205K1Z0',
    gstLegalName: 'Acme Corp Pvt Ltd',
    gstTradeName: 'Acme',
    gstStatus: 'Active',
    gstRegistrationDate: '2020-01-15',
    gstBusinessType: 'Private Limited Company',
    gstAddress: '123 Main St',
    gstCity: 'Mumbai',
    gstState: 'Maharashtra',
    gstPincode: '400001',
    isGstCorporateTaxpayer: true,
    panNumber: 'AABCT9205K',
    companyEmail: 'corp@acme.com',
    companyPhone: '+919812345678',
    customerContact: 'Jane Smith',
    isRegisteredMsme: false,
    website: 'https://acme.com',
    ...overrides,
  } as VendorInviteFromGSTDTO
}

function createWithProfileArg() {
  return mockVendorRepo.createWithProfile.mock.calls[0][0] as {
    vendor: Record<string, unknown>
    profile: Record<string, unknown>
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.NEXTAUTH_URL = 'https://vms.test'
  mockVendorRepo.findByGstNumber.mockResolvedValue(null)
  mockUserRepo.findByEmail.mockResolvedValue(null)
  mockInviteRepo.findActivePendingByEmail.mockResolvedValue(null)
  mockPanEntity.findOrCreate.mockResolvedValue({ id: 'pan_1' })
  mockVendorRepo.createWithProfile.mockResolvedValue({ id: 'v_new' })
  mockInviteRepo.createForVendor.mockResolvedValue({ id: 'inv_1', token: 'tok_abc' })
  mockAudit.mockResolvedValue(undefined)
  mockInitiateWorkflow.mockResolvedValue(undefined)
})

describe('vendorService.inviteFromGST — conflicts', () => {
  it('throws ConflictError when the GST number is already registered', async () => {
    mockVendorRepo.findByGstNumber.mockResolvedValue({ id: 'v_existing' })
    await expect(vendorService.inviteFromGST(buildDto(), actor)).rejects.toBeInstanceOf(ConflictError)
    expect(mockVendorRepo.createWithProfile).not.toHaveBeenCalled()
  })

  it('throws ConflictError when the invitation email already belongs to a user', async () => {
    mockUserRepo.findByEmail.mockResolvedValue({ id: 'u_existing' })
    await expect(vendorService.inviteFromGST(buildDto(), actor)).rejects.toBeInstanceOf(ConflictError)
    expect(mockInviteRepo.createForVendor).not.toHaveBeenCalled()
  })

  it('throws ConflictError when an active pending invitation already exists', async () => {
    mockInviteRepo.findActivePendingByEmail.mockResolvedValue({ id: 'inv_old' })
    await expect(vendorService.inviteFromGST(buildDto(), actor)).rejects.toBeInstanceOf(ConflictError)
    expect(mockVendorRepo.createWithProfile).not.toHaveBeenCalled()
  })
})

describe('vendorService.inviteFromGST — happy path', () => {
  it('creates a DRAFT vendor + invitation and does NOT initiate a workflow', async () => {
    const result = await vendorService.inviteFromGST(buildDto(), actor)

    expect(result).toEqual({
      vendorId: 'v_new',
      invitationId: 'inv_1',
      invitationUrl: 'https://vms.test/vendor-registration/tok_abc',
    })

    const { vendor } = createWithProfileArg()
    expect(vendor.status).toBe(VENDOR_STATUS.DRAFT)
    expect(vendor.workflowStatus).toBeNull()
    expect(vendor.gstVerified).toBe(true)
    expect(vendor.initiatorId).toBe('u_actor')

    // Invitations are an explicit non-workflow path — the employee triggers approval later.
    expect(mockInitiateWorkflow).not.toHaveBeenCalled()
  })

  it('enqueues the invitation email reliably inside the transaction', async () => {
    await vendorService.inviteFromGST(buildDto(), actor)

    expect(mockEnqueueInvitation).toHaveBeenCalledTimes(1)
    const [tx, args] = mockEnqueueInvitation.mock.calls[0]
    expect(tx).toBeDefined()
    expect(args).toEqual({
      vendorId: 'v_new',
      recipient: 'recipient@example.com',
      businessName: 'Acme Corp Pvt Ltd',
      invitationUrl: 'https://vms.test/vendor-registration/tok_abc',
      createdBy: 'u_actor',
    })
  })

  it('logs an INVITE_VENDOR Success audit entry', async () => {
    await vendorService.inviteFromGST(buildDto(), actor)
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u_actor',
        action: 'INVITE_VENDOR',
        entityType: 'VENDOR',
        entityId: 'v_new',
        status: 'Success',
        metadata: expect.objectContaining({
          invitationEmail: 'recipient@example.com',
          invitationId: 'inv_1',
        }),
      }),
    )
  })

  it('passes the PAN and legal name to the PanEntity service', async () => {
    await vendorService.inviteFromGST(buildDto(), actor)
    expect(mockPanEntity.findOrCreate).toHaveBeenCalledWith('AABCT9205K', 'Acme Corp Pvt Ltd')
  })
})

describe('vendorService.inviteFromGST — failure path', () => {
  it('logs a Failure audit entry and rethrows when invitation creation fails', async () => {
    mockInviteRepo.createForVendor.mockRejectedValue(new Error('db down'))
    await expect(vendorService.inviteFromGST(buildDto(), actor)).rejects.toThrow(/db down/)
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'INVITE_VENDOR',
        status: 'Failure',
        metadata: expect.objectContaining({ error: 'db down' }),
      }),
    )
  })
})
