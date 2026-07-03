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
    replaceContacts: vi.fn(),
    syncBankAccounts: vi.fn(),
    replaceDocuments: vi.fn(),
  },
}))

vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))
vi.mock('@/lib/workflow/workflow-engine', () => ({ initiateWorkflow: vi.fn() }))

// computeVendorDiff has its own concern (and warrants its own unit test). Here we
// control its verdict to drive the "no changes" guard and the audit metadata.
vi.mock('@/lib/vendor/vendor-diff', () => ({ computeVendorDiff: vi.fn() }))

// lib/risk-categorization is intentionally NOT mocked — verify real server-side scoring.

import { vendorService } from '@/lib/services/vendor.service'
import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { logAudit } from '@/lib/audit'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { computeVendorDiff } from '@/lib/vendor/vendor-diff'
import { computeRiskScore } from '@/lib/risk/risk-categorization'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import type { VendorUpdateDTO } from '@/lib/dto/vendor'

const mockVendorRepo = vendorRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockAudit = logAudit as unknown as ReturnType<typeof vi.fn>
const mockInitiateWorkflow = initiateWorkflow as unknown as ReturnType<typeof vi.fn>
const mockComputeDiff = computeVendorDiff as unknown as ReturnType<typeof vi.fn>

const actor = { userId: 'u_actor' }
const VENDOR_ID = 'v_1'

const completeRiskAnswers = {
  'criticality-of-service': 1,
  'difficulty-to-replace-vendor': 2,
  'data-access': 1,
  'mode-of-access': 2,
  'cloud-based-service': 1,
  'expected-contract-value': 3,
  'compliance-with-laws': 1,
} as const

function buildDto(overrides: Partial<VendorUpdateDTO> = {}): VendorUpdateDTO {
  return {
    isGstCorporateTaxpayer: true,
    businessName: 'Acme Corp Pvt Ltd',
    natureOfBusiness: 'IT Services',
    gstNumber: undefined,
    gstVerified: undefined,
    website: 'https://acme.com',
    isRegisteredMsme: false,
    panNumber: 'AABCT9205K',
    companyEmail: 'corp@acme.com',
    companyPhone: '+919812345678',
    customerContact: 'Jane Smith',
    paymentFrequency: 'Recurring',
    paygroup: 'NEFT',
    natureOfExperience: '5 years',
    eInvoice: false,
    isExistingKotakVendor: false,
    isRelatedToBroker: false,
    isRelatedToEmployee: false,
    backgroundChecksPerformed: true,
    backgroundChecksRemarks: 'All checks cleared',
    isVendorReferred: false,
    reasonForVendorSelection: 'Competitive pricing',
    contacts: [
      { contactName: 'Jane Smith', email: 'jane@acme.com', phoneNumber: '+919812345678', isPrimary: true },
    ],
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
  } as VendorUpdateDTO
}

function updateCoreArg() {
  return mockVendorRepo.updateCore.mock.calls[0][1] as Record<string, unknown>
}
function updateProfileArg() {
  return mockVendorRepo.updateProfile.mock.calls[0][1] as Record<string, unknown>
}

beforeEach(() => {
  vi.clearAllMocks()
  mockVendorRepo.findForUpdateForm.mockResolvedValue({
    status: VENDOR_STATUS.ACTIVE,
    gstVerified: false,
  })
  mockVendorRepo.updateCore.mockResolvedValue(undefined)
  mockVendorRepo.updateProfile.mockResolvedValue(undefined)
  mockVendorRepo.replaceContacts.mockResolvedValue(undefined)
  mockVendorRepo.syncBankAccounts.mockResolvedValue(undefined)
  mockVendorRepo.replaceDocuments.mockResolvedValue(undefined)
  mockInitiateWorkflow.mockResolvedValue(undefined)
  mockAudit.mockResolvedValue(undefined)
  // Default: there ARE changes.
  mockComputeDiff.mockReturnValue({ meta: { hasAnyChange: true, changedFieldCount: 3 } })
})

describe('vendorService.submitVendorUpdate — guards', () => {
  it('throws NotFoundError when the vendor does not exist', async () => {
    mockVendorRepo.findForUpdateForm.mockResolvedValue(null)
    await expect(
      vendorService.submitVendorUpdate(VENDOR_ID, buildDto(), [], actor),
    ).rejects.toBeInstanceOf(NotFoundError)
    expect(mockInitiateWorkflow).not.toHaveBeenCalled()
  })

  it('throws ConflictError when the vendor is not Active', async () => {
    mockVendorRepo.findForUpdateForm.mockResolvedValue({ status: VENDOR_STATUS.INACTIVE, gstVerified: false })
    await expect(
      vendorService.submitVendorUpdate(VENDOR_ID, buildDto(), [], actor),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(mockVendorRepo.updateCore).not.toHaveBeenCalled()
  })

  it('throws ValidationError when no fields changed', async () => {
    mockComputeDiff.mockReturnValue({ meta: { hasAnyChange: false, changedFieldCount: 0 } })
    await expect(
      vendorService.submitVendorUpdate(VENDOR_ID, buildDto(), [], actor),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(mockVendorRepo.updateCore).not.toHaveBeenCalled()
    expect(mockInitiateWorkflow).not.toHaveBeenCalled()
  })
})

describe('vendorService.submitVendorUpdate — happy path', () => {
  it('moves the vendor to SUBMITTED, re-initiates the workflow, and audits success with the diff', async () => {
    const result = await vendorService.submitVendorUpdate(VENDOR_ID, buildDto(), [], actor)

    expect(result).toEqual({ vendorId: VENDOR_ID })
    expect(updateCoreArg().status).toBe(VENDOR_STATUS.SUBMITTED)

    expect(mockInitiateWorkflow).toHaveBeenCalledWith({
      entityType: 'VENDOR_REGISTRATION',
      entityId: VENDOR_ID,
      createdBy: 'u_actor',
    })
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        entityType: 'VENDOR',
        entityId: VENDOR_ID,
        status: 'Success',
        oldValues: expect.any(Object),
        newValues: expect.any(Object),
        metadata: expect.objectContaining({
          updateRequestedFromActive: true,
          submittedForApproval: true,
          changedFieldCount: 3,
        }),
      }),
    )
  })

  it('rewrites contacts, bank accounts (paired by index), and documents', async () => {
    const dto = buildDto()
    const incoming = [{ id: 'ba_existing' }]
    await vendorService.submitVendorUpdate(VENDOR_ID, dto, incoming, actor)

    expect(mockVendorRepo.replaceContacts).toHaveBeenCalledWith(VENDOR_ID, dto.contacts, expect.anything())
    expect(mockVendorRepo.syncBankAccounts).toHaveBeenCalledWith(
      VENDOR_ID,
      [{ id: 'ba_existing', data: dto.bankAccounts[0] }],
      expect.anything(),
    )
    expect(mockVendorRepo.replaceDocuments).toHaveBeenCalledWith(VENDOR_ID, [], 'u_actor', expect.anything())
  })
})

describe('vendorService.submitVendorUpdate — risk score', () => {
  it('computes and persists the risk score server-side', async () => {
    await vendorService.submitVendorUpdate(
      VENDOR_ID,
      buildDto({ riskAssessmentAnswers: { ...completeRiskAnswers } }),
      [],
      actor,
    )
    const expected = computeRiskScore({ ...completeRiskAnswers })
    expect(updateProfileArg().riskTotalScore).toBe(expected.score)
    expect(updateProfileArg().riskCategory).toBe(expected.category)
  })

  it('throws ValidationError (before the diff check) when risk answers are incomplete', async () => {
    const { 'compliance-with-laws': _omit, ...partial } = completeRiskAnswers
    await expect(
      vendorService.submitVendorUpdate(VENDOR_ID, buildDto({ riskAssessmentAnswers: partial }), [], actor),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(mockComputeDiff).not.toHaveBeenCalled()
    expect(mockVendorRepo.updateCore).not.toHaveBeenCalled()
    expect(mockInitiateWorkflow).not.toHaveBeenCalled()
  })
})

describe('vendorService.submitVendorUpdate — failure path', () => {
  it('propagates a workflow failure and audits Failure with updateRequestedFromActive', async () => {
    mockInitiateWorkflow.mockRejectedValue(new Error('no active superior'))
    await expect(
      vendorService.submitVendorUpdate(VENDOR_ID, buildDto(), [], actor),
    ).rejects.toThrow(/no active superior/)
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Failure',
        metadata: expect.objectContaining({ updateRequestedFromActive: true, error: 'no active superior' }),
      }),
    )
  })
})
