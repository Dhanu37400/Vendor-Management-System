import { describe, it, expect } from 'vitest'
import { vendorSelfSubmitSchema } from '../vendor-creation-wizard'

const validBankAccount = {
  bankMasterId: 'bank-master-id-1',
  bankName: 'HDFC Bank',
  accountNumber: '123456789012',
  ifscCode: 'HDFC0001234',
  accountHolderName: 'Acme Corp Pvt Ltd',
  accountType: 'Current' as const,
  address: '123 Branch Road',
  stateId: 'state-id-1',
  city: 'Mumbai',
  pinCode: '400001',
  crn: '',
}

const baseValidPayload = {
  bankAccounts: [validBankAccount],
  paygroup: 'NEFT' as const,
  natureOfBusiness: 'IT Services',
  natureOfExperience: '5 years in banking software',
  eInvoice: true,
  documents: [],
}

describe('vendorSelfSubmitSchema', () => {
  it('accepts the happy path with one bank account, paygroup details, and no documents', () => {
    const result = vendorSelfSubmitSchema.safeParse(baseValidPayload)
    expect(result.success).toBe(true)
  })

  it('rejects when bankAccounts array is empty', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [],
    })
    expect(result.success).toBe(false)
  })

  it('rejects when bankAccounts is missing entirely', () => {
    const { bankAccounts: _omit, ...rest } = baseValidPayload
    void _omit
    const result = vendorSelfSubmitSchema.safeParse(rest)
    expect(result.success).toBe(false)
  })

  it('rejects a Kotak account without a CRN', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [
        {
          ...validBankAccount,
          bankName: 'Kotak Mahindra Bank',
          crn: '',
        },
      ],
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(
        result.error.issues.some((i) => /CRN/i.test(i.message)),
      ).toBe(true)
    }
  })

  it('accepts a Kotak account with a CRN', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [
        {
          ...validBankAccount,
          bankName: 'Kotak Mahindra Bank',
          crn: 'CRN12345',
        },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('accepts an empty documents array', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      documents: [],
    })
    expect(result.success).toBe(true)
  })

  it('accepts documents when properly shaped', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      documents: [
        {
          documentTypeId: 'doc-type-1',
          url: 'https://example.com/file.pdf',
          fileName: 'file.pdf',
          fileSize: 1024,
          mimeType: 'application/pdf',
        },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid IFSC code', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      bankAccounts: [{ ...validBankAccount, ifscCode: 'BAD123' }],
    })
    expect(result.success).toBe(false)
  })

  it('rejects an invalid paygroup', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      paygroup: 'CASH',
    })
    expect(result.success).toBe(false)
  })

  it('rejects when natureOfBusiness is empty', () => {
    const result = vendorSelfSubmitSchema.safeParse({
      ...baseValidPayload,
      natureOfBusiness: '',
    })
    expect(result.success).toBe(false)
  })
})
