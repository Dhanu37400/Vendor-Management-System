import { describe, it, expect, vi, beforeEach } from 'vitest'

// NB: `server-only` is aliased to an empty stub in vitest.config.ts.

vi.mock('@/lib/db', () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: unknown) => unknown) => cb({})),
  },
}))

vi.mock('@/lib/repositories/vendor.repository', () => ({
  vendorRepository: {
    findForUpdateForm: vi.fn(),
    updateCore: vi.fn(),
    updateProfile: vi.fn(),
    createContacts: vi.fn(),
    createBankAccounts: vi.fn(),
    createDocuments: vi.fn(),
  },
}))

vi.mock('@/lib/repositories/vendor-invitation.repository', () => ({
  vendorInvitationRepository: {
    findByToken: vi.fn(),
    markCompleted: vi.fn(),
  },
}))

vi.mock('@/lib/repositories/user.repository', () => ({
  userRepository: { findByEmail: vi.fn(), create: vi.fn() },
}))

vi.mock('@/lib/repositories/role.repository', () => ({
  roleRepository: { findByName: vi.fn() },
}))

vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('@/lib/workflow/workflow-engine', () => ({ initiateWorkflow: vi.fn() }))
vi.mock('@/lib/integrations/email/notification-service', () => ({
  enqueueVendorSubmittedNotification: vi.fn(),
}))
vi.mock('bcryptjs', () => ({ default: { hash: vi.fn().mockResolvedValue('hashed') } }))

import { vendorService } from '@/lib/services/vendor.service'
import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { vendorInvitationRepository } from '@/lib/repositories/vendor-invitation.repository'
import { userRepository } from '@/lib/repositories/user.repository'
import { roleRepository } from '@/lib/repositories/role.repository'
import { logAudit } from '@/lib/audit'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { enqueueVendorSubmittedNotification } from '@/lib/integrations/email/notification-service'
import { ConflictError, NotFoundError } from '@/lib/services/errors'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import { VENDOR_INVITATION_STATUS } from '@/lib/vendor/vendor-invitation-status'
import type { VendorSelfRegistrationDTO } from '@/lib/dto/vendor'

const mockVendorRepo = vendorRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockInviteRepo = vendorInvitationRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockUserRepo = userRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockRoleRepo = roleRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockAudit = logAudit as unknown as ReturnType<typeof vi.fn>
const mockInitiateWorkflow = initiateWorkflow as unknown as ReturnType<typeof vi.fn>
const mockEnqueueSubmitted = enqueueVendorSubmittedNotification as unknown as ReturnType<typeof vi.fn>

const TOKEN = 'tok_valid'
const FUTURE = new Date('2999-01-01')

function buildInvitation(overrides: Record<string, unknown> = {}) {
  return {
    id: 'inv_1',
    token: TOKEN,
    email: 'invited@example.com',
    status: VENDOR_INVITATION_STATUS.PENDING,
    expiresAt: FUTURE,
    gstVerified: true,
    gstNumber: '27AABCT9205K1Z0',
    vendorId: 'v_draft',
    createdBy: 'u_inviter',
    ...overrides,
  }
}

function buildDraftVendor(overrides: Record<string, unknown> = {}) {
  return {
    id: 'v_draft',
    businessName: 'Acme Corp Pvt Ltd',
    initiatorId: 'u_inviter',
    status: VENDOR_STATUS.DRAFT,
    profile: {
      customerContact: 'Jane Smith',
      companyEmail: 'corp@acme.com',
      companyPhone: '+919812345678',
    },
    ...overrides,
  }
}

function buildDto(overrides: Partial<VendorSelfRegistrationDTO> = {}): VendorSelfRegistrationDTO {
  return {
    natureOfBusiness: 'IT Services',
    natureOfExperience: '5 years',
    paygroup: 'NEFT',
    eInvoice: false,
    isRegisteredMsme: false,
    bankAccounts: [
      {
        bankMasterId: 'bank-1',
        bankName: 'HDFC Bank',
        accountNumber: '123456789012',
        ifscCode: 'HDFC0001234',
        accountHolderName: 'Acme Corp Pvt Ltd',
        accountType: 'Current',
        address: '123 Main St, Mumbai',
        stateId: 'state-1',
        city: 'Mumbai',
        pinCode: '400001',
      },
    ],
    ...overrides,
  } as VendorSelfRegistrationDTO
}

beforeEach(() => {
  vi.clearAllMocks()
  mockInviteRepo.findByToken.mockResolvedValue(buildInvitation())
  mockInviteRepo.markCompleted.mockResolvedValue(undefined)
  mockVendorRepo.findForUpdateForm.mockResolvedValue(buildDraftVendor())
  mockVendorRepo.updateCore.mockResolvedValue(undefined)
  mockVendorRepo.updateProfile.mockResolvedValue(undefined)
  mockVendorRepo.createContacts.mockResolvedValue(undefined)
  mockVendorRepo.createBankAccounts.mockResolvedValue(undefined)
  mockVendorRepo.createDocuments.mockResolvedValue(undefined)
  mockUserRepo.findByEmail.mockResolvedValue(null)
  mockUserRepo.create.mockResolvedValue({ id: 'u_vendor' })
  mockRoleRepo.findByName.mockResolvedValue({ id: 'role_vendor' })
  mockAudit.mockResolvedValue(undefined)
  mockInitiateWorkflow.mockResolvedValue(undefined)
})

describe('vendorService.submitSelfRegistration — token / draft guards', () => {
  it('throws NotFoundError for an unknown token', async () => {
    mockInviteRepo.findByToken.mockResolvedValue(null)
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toBeInstanceOf(NotFoundError)
  })

  it('throws NotFoundError when the invitation is already completed', async () => {
    mockInviteRepo.findByToken.mockResolvedValue(
      buildInvitation({ status: VENDOR_INVITATION_STATUS.COMPLETED }),
    )
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toBeInstanceOf(NotFoundError)
  })

  it('throws NotFoundError when the invitation has expired', async () => {
    mockInviteRepo.findByToken.mockResolvedValue(buildInvitation({ expiresAt: new Date('2000-01-01') }))
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toBeInstanceOf(NotFoundError)
  })

  it('throws ConflictError when the invitation lacks a verified GST', async () => {
    mockInviteRepo.findByToken.mockResolvedValue(buildInvitation({ gstVerified: false }))
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toBeInstanceOf(ConflictError)
  })

  it('throws ConflictError when the draft vendor is not found', async () => {
    mockVendorRepo.findForUpdateForm.mockResolvedValue(null)
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toBeInstanceOf(ConflictError)
  })

  it('throws ConflictError when the draft was already submitted (not in DRAFT)', async () => {
    mockVendorRepo.findForUpdateForm.mockResolvedValue(
      buildDraftVendor({ status: VENDOR_STATUS.PENDING_REVIEW }),
    )
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toBeInstanceOf(ConflictError)
  })
})

describe('vendorService.submitSelfRegistration — happy path', () => {
  it('moves the draft to PENDING_REVIEW, completes the invitation, and does NOT initiate a workflow', async () => {
    const result = await vendorService.submitSelfRegistration(TOKEN, buildDto())

    expect(result).toEqual({ vendorId: 'v_draft' })

    const coreArg = mockVendorRepo.updateCore.mock.calls[0][1] as Record<string, unknown>
    expect(coreArg.status).toBe(VENDOR_STATUS.PENDING_REVIEW)
    // No vendor user is created during self-registration; the draft is not linked to a user.
    expect(coreArg.userId).toBeUndefined()

    expect(mockInviteRepo.markCompleted).toHaveBeenCalledWith(TOKEN, expect.anything())

    // Self-registration deliberately defers workflow initiation to the employee review step.
    expect(mockInitiateWorkflow).not.toHaveBeenCalled()
  })

  it('notifies the initiator (inviter) that the vendor is awaiting review', async () => {
    process.env.NEXTAUTH_URL = 'https://vms.test'
    await vendorService.submitSelfRegistration(TOKEN, buildDto())

    expect(mockEnqueueSubmitted).toHaveBeenCalledTimes(1)
    const [tx, args] = mockEnqueueSubmitted.mock.calls[0]
    expect(tx).toBeDefined()
    expect(args).toEqual({
      vendorId: 'v_draft',
      initiatorUserId: 'u_inviter',
      businessName: 'Acme Corp Pvt Ltd',
      reviewUrl: 'https://vms.test/vendors/review/v_draft',
      createdBy: 'u_inviter',
    })
  })

  it('does NOT create a vendor user account', async () => {
    await vendorService.submitSelfRegistration(TOKEN, buildDto())
    expect(mockUserRepo.create).not.toHaveBeenCalled()
  })

  it('seeds a single primary contact from the draft profile', async () => {
    await vendorService.submitSelfRegistration(TOKEN, buildDto())
    expect(mockVendorRepo.createContacts).toHaveBeenCalledWith(
      'v_draft',
      [
        {
          contactName: 'Jane Smith',
          email: 'corp@acme.com',
          phoneNumber: '+919812345678',
          isPrimary: true,
        },
      ],
      expect.anything(),
    )
  })

  it('persists the submitted bank accounts and logs a SUBMIT Success audit', async () => {
    const dto = buildDto()
    await vendorService.submitSelfRegistration(TOKEN, dto)

    expect(mockVendorRepo.createBankAccounts).toHaveBeenCalledWith('v_draft', dto.bankAccounts, expect.anything())
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SELF_REGISTER',
        entityType: 'VENDOR',
        entityId: 'v_draft',
        status: 'Success',
        metadata: expect.objectContaining({ submittedBy: 'VENDOR_SELF', awaitingEmployeeReview: true }),
      }),
    )
  })
})

describe('vendorService.submitSelfRegistration — in-transaction failures', () => {
  it('rethrows and writes no audit when the transaction fails before IDs are known', async () => {
    mockVendorRepo.createBankAccounts.mockRejectedValue(new Error('insert failed'))
    await expect(vendorService.submitSelfRegistration(TOKEN, buildDto())).rejects.toThrow(/insert failed/)
    // createdVendorId is only assigned after the transaction commits,
    // so a mid-transaction failure produces no audit entry.
    expect(mockAudit).not.toHaveBeenCalled()
  })
})
