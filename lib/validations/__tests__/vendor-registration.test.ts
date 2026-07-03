import { describe, it, expect } from 'vitest'
import {
  vendorRegistrationSchema,
  contactSchema,
  bankAccountSchema,
} from '../vendor-registration'

const validContact = {
  contactName: 'Jane Smith',
  email: 'jane@acme.com',
  phoneNumber: '+919812345678',
  isPrimary: true,
}

const validBankAccount = {
  bankMasterId: 'bank-1',
  bankName: 'HDFC Bank',
  accountNumber: '123456789012',
  ifscCode: 'HDFC0001234',
  accountHolderName: 'Acme Corp Pvt Ltd',
  accountType: 'Current' as const,
  address: '123 Main St, Mumbai',
  stateId: 'state-1',
  city: 'Mumbai',
  pinCode: '400001',
}

// All 7 risk question IDs from lib/data/risk-categorization.json
const completeRiskAnswers = {
  'criticality-of-service': 1,
  'difficulty-to-replace-vendor': 2,
  'data-access': 1,
  'mode-of-access': 2,
  'cloud-based-service': 1,
  'expected-contract-value': 3,
  'compliance-with-laws': 1,
} as const

const baseValidPayload = {
  isGstCorporateTaxpayer: true,
  businessName: 'Acme Corp Pvt Ltd',
  natureOfBusiness: 'IT Services',
  gstNumber: '27AABCT9205K1Z0',
  gstVerified: true,
  website: 'https://acme.com',
  isRegisteredMsme: false,
  panNumber: 'AABCT9205K',
  companyEmail: 'corp@acme.com',
  companyPhone: '+919812345678',
  customerContact: 'Jane Smith',
  paymentFrequency: 'Recurring' as const,
  paygroup: 'NEFT' as const,
  natureOfExperience: '5 years',
  eInvoice: false,
  isExistingKotakVendor: false,
  isRelatedToBroker: false,
  isRelatedToEmployee: false,
  backgroundChecksPerformed: true,
  backgroundChecksRemarks: 'All checks cleared',
  isVendorReferred: false,
  reasonForVendorSelection: 'Competitive pricing and proven track record',
  contacts: [validContact],
  bankAccounts: [validBankAccount],
}

describe('vendorRegistrationSchema', () => {
  it('accepts a fully populated valid payload', () => {
    const result = vendorRegistrationSchema.safeParse(baseValidPayload)
    expect(result.success).toBe(true)
  })

  // --- PAN ---
  it('rejects a malformed PAN number', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      panNumber: 'ABC123',
    })
    expect(result.success).toBe(false)
  })

  // --- contacts / primary-contact rule ---
  it('requires at least one contact', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      contacts: [],
    })
    expect(result.success).toBe(false)
  })

  it('rejects when no contact is marked primary', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      contacts: [{ ...validContact, isPrimary: false }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => /primary contact/i.test(i.message))).toBe(true)
    }
  })

  it('rejects when more than one contact is marked primary', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      contacts: [
        { ...validContact, isPrimary: true },
        { ...validContact, email: 'second@acme.com', isPrimary: true },
      ],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => /primary contact/i.test(i.message))).toBe(true)
    }
  })

  it('accepts exactly one primary among multiple contacts', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      contacts: [
        { ...validContact, isPrimary: true },
        { ...validContact, email: 'second@acme.com', isPrimary: false },
      ],
    })
    expect(result.success).toBe(true)
  })

  // --- bank accounts ---
  it('requires at least one bank account', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [],
    })
    expect(result.success).toBe(false)
  })

  it('requires CRN for a Kotak bank account', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [{ ...validBankAccount, bankName: 'Kotak Mahindra Bank' }],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => /CRN/i.test(i.message))).toBe(true)
    }
  })

  it('accepts a Kotak bank account when CRN is provided', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [{ ...validBankAccount, bankName: 'Kotak Mahindra Bank', crn: '1234567890' }],
    })
    expect(result.success).toBe(true)
  })

  it('rejects a malformed IFSC code', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [{ ...validBankAccount, ifscCode: 'INVALID' }],
    })
    expect(result.success).toBe(false)
  })

  // --- relationship flag <-> id pairings ---
  it('requires kotakGroupCompanyId when isExistingKotakVendor is true', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      isExistingKotakVendor: true,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('kotakGroupCompanyId'))).toBe(true)
    }
  })

  it('requires brokerId and brokerName when isRelatedToBroker is true', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      isRelatedToBroker: true,
      brokerId: 'broker-1',
      // brokerName missing
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('brokerId'))).toBe(true)
    }
  })

  it('accepts broker relation when both id and name are provided', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      isRelatedToBroker: true,
      brokerId: 'broker-1',
      brokerName: 'Acme Brokers',
    })
    expect(result.success).toBe(true)
  })

  it('requires relatedEmployeeId and name when isRelatedToEmployee is true', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      isRelatedToEmployee: true,
      // both missing
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('relatedEmployeeId'))).toBe(true)
    }
  })

  it('requires referredByEmployeeId and name when isVendorReferred is true', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      isVendorReferred: true,
      referredByEmployeeName: 'John Doe',
      // referredByEmployeeId missing
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('referredByEmployeeId'))).toBe(true)
    }
  })

  // --- background checks ---
  it('requires backgroundChecksRemarks', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      backgroundChecksRemarks: '',
    })
    expect(result.success).toBe(false)
  })

  // --- reason for selection ---
  it('requires reasonForVendorSelection', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      reasonForVendorSelection: '',
    })
    expect(result.success).toBe(false)
  })

  // --- risk assessment answers (optional, but must be complete when present) ---
  it('accepts omitted riskAssessmentAnswers', () => {
    const { ...payload } = baseValidPayload
    const result = vendorRegistrationSchema.safeParse(payload)
    expect(result.success).toBe(true)
  })

  it('accepts a complete set of risk answers', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      riskAssessmentAnswers: completeRiskAnswers,
    })
    expect(result.success).toBe(true)
  })

  it('rejects a partial set of risk answers', () => {
    const { 'compliance-with-laws': _omit, ...partial } = completeRiskAnswers
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      riskAssessmentAnswers: partial,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(
        result.error.issues.some((i) => i.path.includes('riskAssessmentAnswers')),
      ).toBe(true)
    }
  })

  it('rejects an out-of-range risk answer value', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      riskAssessmentAnswers: { ...completeRiskAnswers, 'data-access': 5 },
    })
    expect(result.success).toBe(false)
  })

  // --- contact field validation ---
  it('rejects an invalid contact email', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      contacts: [{ ...validContact, email: 'not-an-email' }],
    })
    expect(result.success).toBe(false)
  })

  // --- company fields ---
  it('rejects an invalid companyEmail', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      companyEmail: 'not-an-email',
    })
    expect(result.success).toBe(false)
  })

  it('rejects an invalid companyPhone', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      companyPhone: 'not-a-phone',
    })
    expect(result.success).toBe(false)
  })

  // --- website ---
  it('accepts an empty website', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      website: '',
    })
    expect(result.success).toBe(true)
  })

  it('rejects a malformed website', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      website: 'not a url',
    })
    expect(result.success).toBe(false)
  })

  // --- enums ---
  it('rejects an invalid paygroup', () => {
    const result = vendorRegistrationSchema.safeParse({
      ...baseValidPayload,
      paygroup: 'Wire',
    })
    expect(result.success).toBe(false)
  })
})

describe('contactSchema', () => {
  it('defaults isPrimary to false when omitted', () => {
    const { isPrimary: _omit, ...withoutPrimary } = validContact
    const result = contactSchema.safeParse(withoutPrimary)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.isPrimary).toBe(false)
    }
  })

  it('rejects a too-short contact name', () => {
    const result = contactSchema.safeParse({ ...validContact, contactName: 'J' })
    expect(result.success).toBe(false)
  })
})

describe('bankAccountSchema', () => {
  it('accepts a valid non-Kotak account without CRN', () => {
    const result = bankAccountSchema.safeParse(validBankAccount)
    expect(result.success).toBe(true)
  })

  it('rejects an invalid PIN code', () => {
    const result = bankAccountSchema.safeParse({ ...validBankAccount, pinCode: '0123' })
    expect(result.success).toBe(false)
  })

  it('rejects an invalid account type', () => {
    const result = bankAccountSchema.safeParse({ ...validBankAccount, accountType: 'Fixed' })
    expect(result.success).toBe(false)
  })
})
