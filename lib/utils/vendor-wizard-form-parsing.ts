import 'server-only'
import type { Vendor, VendorProfile } from '@prisma/client'

export interface IncomingBankAccount {
  id?: string
  bankMasterId?: string
  bankName: string
  accountNumber: string
  ifscCode: string
  accountHolderName: string
  accountType: 'Savings' | 'Current'
  address?: string
  stateId?: string
  city?: string
  pinCode?: string
  crn?: string
  verificationStatus?:
    | 'NOT_VERIFIED'
    | 'PENDING'
    | 'VERIFIED'
    | 'NAME_MISMATCH'
    | 'INVALID'
    | 'FAILED'
  verificationFavId?: string
  verificationFaId?: string
  verificationContactId?: string
  registeredName?: string | null
  nameMatchScore?: number | null
}

type SnapshotForFallback = Vendor & { profile: VendorProfile | null }

export interface ParsedVendorWizardFormData {
  raw: Record<string, unknown>
  incomingBankAccountsRaw: IncomingBankAccount[]
}

export function parseVendorWizardFormData(
  formData: FormData,
  snapshot: SnapshotForFallback,
): ParsedVendorWizardFormData {
  const incomingBankAccountsRaw = JSON.parse(
    (formData.get('bankAccounts') as string) || '[]',
  ) as IncomingBankAccount[]

  const raw: Record<string, unknown> = {
    isGstCorporateTaxpayer:
      formData.get('isGstCorporateTaxpayer') === 'true' || snapshot.isGstCorporateTaxpayer,
    businessName: (formData.get('businessName') as string) || snapshot.businessName,
    natureOfBusiness:
      (formData.get('natureOfBusiness') as string) || snapshot.natureOfBusiness || '',
    gstNumber: (formData.get('gstNumber') as string) || snapshot.gstNumber || undefined,
    gstVerified: formData.get('gstVerified') === 'true' || snapshot.gstVerified,
    gstLegalName: (formData.get('gstLegalName') as string) || snapshot.gstLegalName || undefined,
    gstTradeName: (formData.get('gstTradeName') as string) || snapshot.gstTradeName || undefined,
    gstStatus: (formData.get('gstStatus') as string) || snapshot.gstStatus || undefined,
    gstRegistrationDate:
      (formData.get('gstRegistrationDate') as string) ||
      snapshot.gstRegistrationDate?.toISOString() ||
      undefined,
    gstBusinessType:
      (formData.get('gstBusinessType') as string) || snapshot.gstBusinessType || undefined,
    gstAddress: (formData.get('gstAddress') as string) || snapshot.gstAddress || undefined,
    gstCity: (formData.get('gstCity') as string) || snapshot.gstCity || undefined,
    gstState: (formData.get('gstState') as string) || snapshot.gstState || undefined,
    gstPincode: (formData.get('gstPincode') as string) || snapshot.gstPincode || undefined,
    businessAddress:
      (formData.get('businessAddress') as string) ||
      snapshot.profile?.businessAddress ||
      undefined,
    businessCity:
      (formData.get('businessCity') as string) || snapshot.profile?.businessCity || undefined,
    businessState:
      (formData.get('businessState') as string) || snapshot.profile?.businessState || undefined,
    businessPostalCode:
      (formData.get('businessPostalCode') as string) ||
      snapshot.profile?.businessPostalCode ||
      undefined,
    companyEmail:
      (formData.get('companyEmail') as string) || snapshot.profile?.companyEmail || '',
    companyPhone:
      (formData.get('companyPhone') as string) || snapshot.profile?.companyPhone || '',
    customerContact:
      (formData.get('customerContact') as string) || snapshot.profile?.customerContact || '',
    website: (formData.get('website') as string) || snapshot.website || undefined,
    isRegisteredMsme:
      formData.get('isRegisteredMsme') === 'true' || snapshot.isRegisteredMsme,
    msmeRegistrationNumber:
      (formData.get('msmeRegistrationNumber') as string) || snapshot.msmeNumber || undefined,
    msmeType: (formData.get('msmeType') as string) || snapshot.msmeType || undefined,
    panNumber: (formData.get('panNumber') as string) || snapshot.panNumber,
    msmeNumber: snapshot.msmeNumber || undefined,
    paymentFrequency: formData.get('paymentFrequency') as string,
    paygroup: formData.get('paygroup') as string,
    natureOfExperience: formData.get('natureOfExperience') as string,
    eInvoice: formData.get('eInvoice') === 'true',

    isExistingKotakVendor: formData.get('isExistingKotakVendor') === 'true',
    kotakGroupCompanyId: (formData.get('kotakGroupCompanyId') as string) || undefined,
    isRelatedToBroker: formData.get('isRelatedToBroker') === 'true',
    brokerId: (formData.get('brokerId') as string) || undefined,
    brokerName: (formData.get('brokerName') as string) || undefined,
    isRelatedToEmployee: formData.get('isRelatedToEmployee') === 'true',
    relatedEmployeeId: (formData.get('relatedEmployeeId') as string) || undefined,
    relatedEmployeeName: (formData.get('relatedEmployeeName') as string) || undefined,
    backgroundChecksPerformed: formData.get('backgroundChecksPerformed') === 'true',
    backgroundChecksRemarks: (formData.get('backgroundChecksRemarks') as string) || '',
    isVendorReferred: formData.get('isVendorReferred') === 'true',
    referredByEmployeeId: (formData.get('referredByEmployeeId') as string) || undefined,
    referredByEmployeeName: (formData.get('referredByEmployeeName') as string) || undefined,
    reasonForVendorSelection:
      (formData.get('reasonForVendorSelection') as string) || '',

    contacts: [
      {
        contactName:
          (formData.get('customerContact') as string) ||
          snapshot.profile?.customerContact ||
          snapshot.businessName,
        email:
          (formData.get('companyEmail') as string) || snapshot.profile?.companyEmail || '',
        phoneNumber:
          (formData.get('companyPhone') as string) || snapshot.profile?.companyPhone || '',
        isPrimary: true,
      },
    ],
    bankAccounts: incomingBankAccountsRaw.map((b) => ({
      bankMasterId: b.bankMasterId || '',
      bankName: b.bankName,
      accountNumber: b.accountNumber,
      ifscCode: b.ifscCode,
      accountHolderName: b.accountHolderName,
      accountType: b.accountType,
      address: b.address || '',
      stateId: b.stateId || '',
      city: b.city || '',
      pinCode: b.pinCode || '',
      crn: b.crn || '',
      verificationStatus: b.verificationStatus,
      verificationFavId: b.verificationFavId,
      verificationFaId: b.verificationFaId,
      verificationContactId: b.verificationContactId,
      registeredName: b.registeredName ?? null,
      nameMatchScore: b.nameMatchScore ?? null,
    })),
    documents: (() => {
      const value = formData.get('documents')
      return value ? JSON.parse(value as string) : []
    })(),
    riskAssessmentAnswers: (() => {
      const value = formData.get('riskAssessmentAnswers')
      if (value) {
        try {
          const parsed = JSON.parse(value as string)
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            return parsed
          }
        } catch {
          // fall through to existing
        }
      }
      const fromDb = snapshot.profile?.riskAssessmentAnswers
      return fromDb && typeof fromDb === 'object'
        ? (fromDb as Record<string, number>)
        : undefined
    })(),
  }

  return { raw, incomingBankAccountsRaw }
}
