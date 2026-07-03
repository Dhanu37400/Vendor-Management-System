import { describe, it, expect, vi, beforeEach } from 'vitest'

// NB: `server-only` is aliased to an empty stub in vitest.config.ts (vendor.service.ts
// and lib/dto/vendor.ts both `import 'server-only'`).

// $transaction just runs the callback with a throwaway tx — every repo is mocked,
// so the tx value is never actually used for DB work.
vi.mock('@/lib/db', () => ({
  prisma: {
    $transaction: vi.fn((cb: (tx: unknown) => unknown) => cb({})),
  },
}))

vi.mock('@/lib/repositories/vendor.repository', () => ({
  vendorRepository: {
    createWithProfile: vi.fn(),
    createContacts: vi.fn(),
    createBankAccounts: vi.fn(),
    createDocuments: vi.fn(),
    countBankAccounts: vi.fn(),
  },
}))

vi.mock('@/lib/repositories/user.repository', () => ({
  userRepository: {
    findByEmail: vi.fn(),
    create: vi.fn(),
  },
}))

vi.mock('@/lib/repositories/role.repository', () => ({
  roleRepository: {
    findByName: vi.fn(),
  },
}))

vi.mock('@/lib/services/pan-entity.service', () => ({
  panEntityService: {
    findOrCreate: vi.fn(),
  },
}))

vi.mock('@/lib/audit', () => ({
  logAudit: vi.fn(),
}))

vi.mock('@/lib/workflow/workflow-engine', () => ({
  initiateWorkflow: vi.fn(),
}))

// bcrypt.hash is real-but-slow; stub it for deterministic, fast runs.
vi.mock('bcryptjs', () => ({
  default: { hash: vi.fn().mockResolvedValue('hashed-temp-password') },
}))

// NOTE: lib/risk-categorization and lib/utils/gst are intentionally NOT mocked —
// the whole point is to verify the service uses the REAL server-side computations.

import { vendorService } from '@/lib/services/vendor.service'
import { vendorRepository } from '@/lib/repositories/vendor.repository'
import { userRepository } from '@/lib/repositories/user.repository'
import { roleRepository } from '@/lib/repositories/role.repository'
import { panEntityService } from '@/lib/services/pan-entity.service'
import { logAudit } from '@/lib/audit'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { computeRiskScore } from '@/lib/risk/risk-categorization'
import { ValidationError } from '@/lib/services/errors'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import type { VendorCreateDTO } from '@/lib/dto/vendor'

const mockVendorRepo = vendorRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockUserRepo = userRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockRoleRepo = roleRepository as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockPanEntity = panEntityService as unknown as Record<string, ReturnType<typeof vi.fn>>
const mockAudit = logAudit as unknown as ReturnType<typeof vi.fn>
const mockInitiateWorkflow = initiateWorkflow as unknown as ReturnType<typeof vi.fn>

const actor = { userId: 'u_actor' }

// All 7 risk question IDs from lib/data/risk-categorization.json.
const completeRiskAnswers = {
  'criticality-of-service': 1,
  'difficulty-to-replace-vendor': 2,
  'data-access': 1,
  'mode-of-access': 2,
  'cloud-based-service': 1,
  'expected-contract-value': 3,
  'compliance-with-laws': 1,
} as const

function buildDto(overrides: Partial<VendorCreateDTO> = {}): VendorCreateDTO {
  return {
    isGstCorporateTaxpayer: true,
    businessName: 'Acme Corp Pvt Ltd',
    natureOfBusiness: 'IT Services',
    gstNumber: undefined,
    gstVerified: false,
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
      {
        contactName: 'Jane Smith',
        email: 'jane@acme.com',
        phoneNumber: '+919812345678',
        isPrimary: true,
      },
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
  } as VendorCreateDTO
}

/** Pull the single `{ vendor, profile }` argument passed to createWithProfile. */
function createWithProfileArg() {
  return mockVendorRepo.createWithProfile.mock.calls[0][0] as {
    vendor: Record<string, unknown>
    profile: Record<string, unknown>
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockPanEntity.findOrCreate.mockResolvedValue({ id: 'pan_1' })
  mockUserRepo.findByEmail.mockResolvedValue(null)
  mockRoleRepo.findByName.mockResolvedValue({ id: 'role_vendor' })
  mockUserRepo.create.mockResolvedValue({ id: 'u_vendor' })
  mockVendorRepo.createWithProfile.mockResolvedValue({ id: 'v_new', businessName: 'Acme Corp Pvt Ltd' })
  mockVendorRepo.createContacts.mockResolvedValue(undefined)
  mockVendorRepo.createBankAccounts.mockResolvedValue(undefined)
  mockVendorRepo.createDocuments.mockResolvedValue(undefined)
  mockVendorRepo.countBankAccounts.mockResolvedValue(1)
  mockInitiateWorkflow.mockResolvedValue(undefined)
  mockAudit.mockResolvedValue(undefined)
})

describe('vendorService.createByEmployee — happy path', () => {
  it('creates a SUBMITTED vendor, initiates the workflow, and returns the result', async () => {
    const result = await vendorService.createByEmployee(buildDto(), actor)

    expect(result).toEqual({ vendorId: 'v_new', businessName: 'Acme Corp Pvt Ltd' })

    const { vendor } = createWithProfileArg()
    expect(vendor.status).toBe(VENDOR_STATUS.SUBMITTED)
    expect(vendor.initiatorId).toBe('u_actor')
    expect(vendor.panEntityId).toBe('pan_1')
    // No vendor user account is created; the vendor is not linked to a user.
    expect(vendor.userId).toBeUndefined()

    expect(mockInitiateWorkflow).toHaveBeenCalledWith({
      entityType: 'VENDOR_REGISTRATION',
      entityId: 'v_new',
      createdBy: 'u_actor',
    })
    expect(mockInitiateWorkflow).toHaveBeenCalledTimes(1)

    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        entityType: 'VENDOR',
        entityId: 'v_new',
        status: 'Success',
        metadata: expect.objectContaining({ createdBy: 'EMPLOYEE', workflowInitiated: true }),
      }),
    )
  })

  it('does NOT create a vendor user account', async () => {
    await vendorService.createByEmployee(buildDto(), actor)
    expect(mockUserRepo.create).not.toHaveBeenCalled()
  })

  it('persists contacts and bank accounts', async () => {
    const dto = buildDto()
    await vendorService.createByEmployee(dto, actor)

    expect(mockVendorRepo.createContacts).toHaveBeenCalledWith('v_new', dto.contacts, expect.anything())
    expect(mockVendorRepo.createBankAccounts).toHaveBeenCalledWith('v_new', dto.bankAccounts, expect.anything())
  })

  it('does not call createDocuments when no documents are supplied', async () => {
    await vendorService.createByEmployee(buildDto(), actor)
    expect(mockVendorRepo.createDocuments).not.toHaveBeenCalled()
  })

  it('persists documents when supplied', async () => {
    const documents = [
      {
        documentTypeId: 'dt_1',
        url: 'https://blob/doc.pdf',
        fileName: 'doc.pdf',
        fileSize: 1024,
        mimeType: 'application/pdf',
      },
    ]
    await vendorService.createByEmployee(buildDto({ documents }), actor)

    expect(mockVendorRepo.createDocuments).toHaveBeenCalledWith('v_new', documents, 'u_actor', expect.anything())
  })
})

describe('vendorService.createByEmployee — server-authoritative risk score', () => {
  it('computes risk score/category server-side and persists them', async () => {
    await vendorService.createByEmployee(
      buildDto({ riskAssessmentAnswers: { ...completeRiskAnswers } }),
      actor,
    )

    const expected = computeRiskScore({ ...completeRiskAnswers })
    const { profile } = createWithProfileArg()
    expect(profile.riskTotalScore).toBe(expected.score)
    expect(profile.riskCategory).toBe(expected.category)
    expect(profile.riskConfigVersion).not.toBeNull()

    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Success',
        metadata: expect.objectContaining({
          riskTotalScore: expected.score,
          riskCategory: expected.category,
        }),
      }),
    )
  })

  it('leaves risk fields null when no answers are provided', async () => {
    await vendorService.createByEmployee(buildDto(), actor)

    const { profile } = createWithProfileArg()
    expect(profile.riskTotalScore).toBeNull()
    expect(profile.riskCategory).toBeNull()
    expect(profile.riskConfigVersion).toBeNull()
  })

  it('throws ValidationError and skips workflow when risk answers are incomplete', async () => {
    const { 'compliance-with-laws': _omit, ...partial } = completeRiskAnswers
    await expect(
      vendorService.createByEmployee(buildDto({ riskAssessmentAnswers: partial }), actor),
    ).rejects.toBeInstanceOf(ValidationError)

    expect(mockVendorRepo.createWithProfile).not.toHaveBeenCalled()
    expect(mockInitiateWorkflow).not.toHaveBeenCalled()
  })
})

describe('vendorService.createByEmployee — PAN derivation', () => {
  it('derives PAN from a verified GST number, overriding the supplied PAN', async () => {
    const dto = buildDto({
      gstNumber: '27AABCT9205K1Z0', // embedded PAN: AABCT9205K
      gstVerified: true,
      panNumber: 'ZZZZZ9999Z', // should be overridden
    })
    await vendorService.createByEmployee(dto, actor)

    const { vendor } = createWithProfileArg()
    expect(vendor.panNumber).toBe('AABCT9205K')

    expect(mockPanEntity.findOrCreate).toHaveBeenCalledWith('AABCT9205K', expect.anything())
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Success',
        metadata: expect.objectContaining({ panExtractionMethod: 'gst_derived' }),
      }),
    )
  })

  it('uses the supplied PAN (manual) when GST is not verified', async () => {
    await vendorService.createByEmployee(buildDto({ panNumber: 'AABCT9205K' }), actor)

    const { vendor } = createWithProfileArg()
    expect(vendor.panNumber).toBe('AABCT9205K')
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Success',
        metadata: expect.objectContaining({ panExtractionMethod: 'manual' }),
      }),
    )
  })
})

describe('vendorService.createByEmployee — failure paths', () => {
  it('propagates a workflow-initiation failure and logs Failure', async () => {
    mockInitiateWorkflow.mockRejectedValue(new Error('no active superior'))

    await expect(vendorService.createByEmployee(buildDto(), actor)).rejects.toThrow(/no active superior/)

    // Vendor row was created inside the transaction before the workflow step.
    expect(mockVendorRepo.createWithProfile).toHaveBeenCalled()
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Failure', metadata: expect.objectContaining({ error: 'no active superior' }) }),
    )
  })
})
