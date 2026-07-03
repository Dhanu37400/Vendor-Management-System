import { describe, it, expect } from 'vitest'
import { inviteVendorFromGSTSchema } from '../vendor-creation-wizard'

const baseValidPayload = {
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
}

describe('inviteVendorFromGSTSchema', () => {
  it('accepts a fully populated payload with status Active', () => {
    const result = inviteVendorFromGSTSchema.safeParse(baseValidPayload)
    expect(result.success).toBe(true)
  })

  it('rejects when gstStatus !== "Active"', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      gstStatus: 'Suspended',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/Active/i)
    }
  })

  it('rejects when invitationEmail is invalid', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      invitationEmail: 'not-an-email',
    })
    expect(result.success).toBe(false)
  })

  it('rejects when GST number is malformed', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      gstNumber: 'INVALID',
    })
    expect(result.success).toBe(false)
  })

  it('rejects when PAN is malformed', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      panNumber: 'ABC123',
    })
    expect(result.success).toBe(false)
  })

  it('rejects when companyPhone is malformed', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      companyPhone: 'not-a-phone',
    })
    expect(result.success).toBe(false)
  })

  it('rejects when customerContact is empty', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      customerContact: '',
    })
    expect(result.success).toBe(false)
  })

  it('requires manual address quartet when isGstCorporateTaxpayer=false', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      isGstCorporateTaxpayer: false,
      // omit businessAddress / businessCity / businessState / businessPostalCode
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => /Manual GST entry/i.test(i.message))).toBe(true)
    }
  })

  it('accepts manual mode when address quartet is provided', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      isGstCorporateTaxpayer: false,
      businessAddress: '456 Other St',
      businessCity: 'Pune',
      businessState: 'Maharashtra',
      businessPostalCode: '411001',
    })
    expect(result.success).toBe(true)
  })

  it('requires msmeType when MSME registered with a number', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      isRegisteredMsme: true,
      msmeRegistrationNumber: 'UDYAM-DL-03-0006399',
      // missing msmeType
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => /MSME Type/i.test(i.message))).toBe(true)
    }
  })

  it('accepts MSME data when type is provided', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      isRegisteredMsme: true,
      msmeRegistrationNumber: 'UDYAM-DL-03-0006399',
      msmeType: 'SMALL',
    })
    expect(result.success).toBe(true)
  })

  it('does not require MSME type when MSME is not registered', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      isRegisteredMsme: false,
    })
    expect(result.success).toBe(true)
  })

  it('accepts empty website', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      website: '',
    })
    expect(result.success).toBe(true)
  })

  it('rejects malformed website', () => {
    const result = inviteVendorFromGSTSchema.safeParse({
      ...baseValidPayload,
      website: 'not a url',
    })
    expect(result.success).toBe(false)
  })
})
