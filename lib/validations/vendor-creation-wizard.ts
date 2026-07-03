import { z } from 'zod'
import { vendorDocumentSchema } from '@/lib/constants/vendor-document-types'

const phoneRegex = /^\+?1?\d{9,15}$/
const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/
const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/

// Step 1: Tax Information
//
// step1ObjectSchema holds the field shape WITHOUT refinements so it can be
// safely composed (via safeExtend) into the full-wizard schema. Zod 4 forbids
// .merge()/.safeExtend() on refined schemas, so refinements are applied once
// on step1Schema (for per-step validation) and again on the combined wizard
// schema. Keep the predicates DRY via step1Refinements.
const step1ObjectSchema = z.object({
  isGstCorporateTaxpayer: z.boolean().default(true),
  gstNumber: z.string().regex(gstRegex, 'Invalid GST number').optional().or(z.literal('')),
  gstVerified: z.boolean().optional(),
  gstLegalName: z.string().optional(),
  gstTradeName: z.string().optional(),
  gstStatus: z.string().optional(),
  gstRegistrationDate: z.string().optional(),
  gstBusinessType: z.string().optional(),
  gstAddress: z.string().optional(),
  gstCity: z.string().optional(),
  gstState: z.string().optional(),
  gstPincode: z.string().optional(),

  businessAddress: z.string().optional(),
  businessCity: z.string().optional(),
  businessState: z.string().optional(),
  businessPostalCode: z.string().optional(),

  website: z.string().url('Invalid URL format').optional().or(z.literal('')),
  companyEmail: z.string().email('Invalid email'),
  companyPhone: z.string().regex(phoneRegex, 'Invalid phone'),
  customerContact: z.string().min(1, 'Customer contact is required'),
  isRegisteredMsme: z.boolean().default(false),
  msmeRegistrationNumber: z.string().optional().or(z.literal('')),
  msmeType: z.enum(['MICRO', 'SMALL', 'MEDIUM'], { message: 'Select MSME type' }).optional(),
  msmeVerified: z.boolean().optional(),
  panNumber: z.string().regex(panRegex, 'Invalid PAN number'),
})

type Step1Fields = z.infer<typeof step1ObjectSchema>

const manualGstHasAddress = (data: Step1Fields) => {
  if (!data.isGstCorporateTaxpayer) {
    return !!(
      data.gstLegalName &&
      data.gstBusinessType &&
      data.businessAddress &&
      data.businessCity &&
      data.businessState &&
      data.businessPostalCode
    )
  }
  return true
}
const manualGstMessage = 'Manual GST entry requires Legal Name, Business Type, and Address details'

const msmeTypeProvidedWhenRegistered = (data: Step1Fields) => {
  if (data.isRegisteredMsme && data.msmeRegistrationNumber) {
    return !!data.msmeType
  }
  return true
}
const msmeTypeMessage = 'MSME Type is required when MSME Registration Number is provided'

export const step1Schema = step1ObjectSchema
  .refine(manualGstHasAddress, { message: manualGstMessage })
  .refine(msmeTypeProvidedWhenRegistered, { message: msmeTypeMessage })

// Invite Vendor From GST (Step 1) — gates the "Invite Vendor to Self-Register" action.
// Mirrors the Step 1 required-field set, plus a strict gstStatus === 'Active' literal.
export const inviteVendorFromGSTSchema = z.object({
  invitationEmail: z.string().email('Invalid invitation recipient email'),

  gstNumber: z.string().regex(gstRegex, 'Invalid GST number'),
  gstLegalName: z.string().min(1, 'GST legal name is required'),
  gstTradeName: z.string().optional().or(z.literal('')),
  gstStatus: z.literal('Active', { message: 'GST status must be Active to invite' }),
  gstRegistrationDate: z.string().min(1, 'GST registration date is required'),
  gstBusinessType: z.string().min(1, 'GST business type is required'),
  gstAddress: z.string().min(1, 'GST address is required'),
  gstCity: z.string().min(1, 'GST city is required'),
  gstState: z.string().min(1, 'GST state is required'),
  gstPincode: z.string().min(1, 'GST pincode is required'),
  isGstCorporateTaxpayer: z.boolean(),

  panNumber: z.string().regex(panRegex, 'Invalid PAN number'),

  companyEmail: z.string().email('Invalid company email'),
  companyPhone: z.string().regex(phoneRegex, 'Invalid phone'),
  customerContact: z.string().min(1, 'Customer contact is required'),

  businessAddress: z.string().optional(),
  businessCity: z.string().optional(),
  businessState: z.string().optional(),
  businessPostalCode: z.string().optional(),

  isRegisteredMsme: z.boolean().default(false),
  msmeRegistrationNumber: z.string().optional().or(z.literal('')),
  msmeType: z.enum(['MICRO', 'SMALL', 'MEDIUM']).optional(),

  website: z.string().url('Invalid URL format').optional().or(z.literal('')),
}).refine((d) => {
  if (!d.isGstCorporateTaxpayer) {
    return !!(d.businessAddress && d.businessCity && d.businessState && d.businessPostalCode)
  }
  return true
}, { message: 'Manual GST entry requires complete address.' })
  .refine((d) => {
    if (d.isRegisteredMsme && d.msmeRegistrationNumber) return !!d.msmeType
    return true
  }, { message: 'MSME Type is required when MSME Registration Number is provided.' })

export type InviteVendorFromGSTInput = z.infer<typeof inviteVendorFromGSTSchema>

// Step 2: Bank Details
export const step2Schema = z.object({
  bankAccounts: z.array(z.object({
    bankMasterId: z.string().min(1, 'Bank name is required'),
    bankName: z.string().min(2, 'Bank name is required'),
    accountNumber: z.string().min(9, 'Invalid account number'),
    ifscCode: z.string().regex(ifscRegex, 'Invalid IFSC code'),
    accountHolderName: z.string().min(2, 'Account holder name is required'),
    accountType: z.enum(['Savings', 'Current'], { message: 'Select account type' }),
    address: z.string().min(5, 'Address is required'),
    stateId: z.string().min(1, 'State is required'),
    city: z.string().min(2, 'City is required'),
    pinCode: z.string().regex(/^[1-9][0-9]{5}$/, 'Invalid PIN code'),
    crn: z.string().optional(),
    verificationStatus: z.enum(['NOT_VERIFIED', 'PENDING', 'VERIFIED', 'NAME_MISMATCH', 'INVALID', 'FAILED']).optional(),
    verificationFavId: z.string().optional(),
    verificationFaId: z.string().optional(),
    verificationContactId: z.string().optional(),
    registeredName: z.string().nullable().optional(),
    nameMatchScore: z.number().int().min(0).max(100).nullable().optional(),
  }).refine((data) => {
    if (data.bankName.toLowerCase().includes('kotak')) {
      return data.crn && data.crn.length > 0
    }
    return true
  }, {
    message: 'CRN is required for Kotak Bank',
    path: ['crn']
  })).min(1, 'At least one bank account is required'),
})

// Step 3: Agreement Details
export const step3Schema = z.object({
  businessAddress: z.string().optional(),
  businessCity: z.string().optional(),
  businessState: z.string().optional(),
  businessPostalCode: z.string().optional(),
})

// Step 4: Paygroup Details
export const step4Schema = z.object({
  paygroup: z.enum(['NEFT', 'Standing Instruction', 'Cheque'], {
    message: 'Select paygroup'
  }),
  natureOfBusiness: z.string().min(1, 'Nature of business is required'),
  natureOfExperience: z.string().min(1, 'Nature of experience is required'),
  eInvoice: z.boolean(),
})

// Step 5: Other Details
export const step5Schema = z.object({
  paymentFrequency: z.enum(['One-time', 'Recurring', 'Project-based'], { message: 'Select payment frequency' }),

  isExistingKotakVendor: z.boolean({ message: 'Select Yes or No' }),
  kotakGroupCompanyId:   z.string().optional(),

  isRelatedToBroker:     z.boolean({ message: 'Select Yes or No' }),
  brokerId:              z.string().optional(),
  brokerName:            z.string().optional(),

  isRelatedToEmployee:   z.boolean({ message: 'Select Yes or No' }),
  relatedEmployeeId:     z.string().optional(),
  relatedEmployeeName:   z.string().optional(),

  backgroundChecksPerformed: z.boolean({ message: 'Select Yes or No' }),
  backgroundChecksRemarks:   z.string().min(1, 'Remarks are required'),

  isVendorReferred:      z.boolean({ message: 'Select Yes or No' }),
  referredByEmployeeId:  z.string().optional(),
  referredByEmployeeName: z.string().optional(),

  reasonForVendorSelection: z.string().min(1, 'Reason for vendor selection is required'),
}).superRefine((data, ctx) => {
  if (data.isExistingKotakVendor && !data.kotakGroupCompanyId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['kotakGroupCompanyId'], message: 'Select Kotak company' })
  }
  if (data.isRelatedToBroker && !data.brokerId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['brokerId'], message: 'Select broker' })
  }
  if (data.isRelatedToEmployee && !data.relatedEmployeeId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['relatedEmployeeId'], message: 'Select employee' })
  }
  if (data.isVendorReferred && !data.referredByEmployeeId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['referredByEmployeeId'], message: 'Select referring employee' })
  }
})

// Step 6: Document Upload (optional)
export const step6Schema = z.object({
  documents: z.array(vendorDocumentSchema).optional(),
})

// Step 7: Risk Categorization (file-name ordinal 7; wizard ordinal 6)
export const step7Schema = z.object({
  riskAssessmentAnswers: z.record(
    z.string(),
    z.union([z.literal(1), z.literal(2), z.literal(3)]),
  ).optional(),
})

// Combined schema for final submission.
// Composed from the unrefined step1ObjectSchema because Zod 4 forbids
// safeExtend on a refined schema. Step 1's refinements are re-applied here.
export const vendorCreationWizardSchema = step1ObjectSchema
  .safeExtend(step2Schema.shape)
  .safeExtend(step3Schema.shape)
  .safeExtend(step4Schema.shape)
  .safeExtend(step6Schema.shape)
  .safeExtend(step7Schema.shape)
  .refine(manualGstHasAddress, { message: manualGstMessage })
  .refine(msmeTypeProvidedWhenRegistered, { message: msmeTypeMessage })
  .and(step5Schema)

// Vendor self-submit boundary: banks + paygroup + optional documents, plus
// MSME (vendor verifies their own Udyam in Step 3). All other Step 1 fields
// come from the draft vendor server-side and must NOT be accepted from the
// client.
const msmeSelfSubmitShape = {
  isRegisteredMsme: z.boolean().default(false),
  msmeRegistrationNumber: z.string().optional().or(z.literal('')),
  msmeType: z.enum(['MICRO', 'SMALL', 'MEDIUM']).optional(),
}

export const vendorSelfSubmitSchema = step2Schema
  .safeExtend(step4Schema.shape)
  .safeExtend(step6Schema.shape)
  .safeExtend(msmeSelfSubmitShape)
  .refine(
    (d) => (d.isRegisteredMsme && d.msmeRegistrationNumber ? !!d.msmeType : true),
    { message: msmeTypeMessage },
  )

export type Step1Data = z.infer<typeof step1Schema>
export type Step2Data = z.infer<typeof step2Schema>
export type Step3Data = z.infer<typeof step3Schema>
export type Step4Data = z.infer<typeof step4Schema>
export type Step5Data = z.infer<typeof step5Schema>
export type Step6Data = z.infer<typeof step6Schema>
export type Step7Data = z.infer<typeof step7Schema>
export type VendorCreationWizardData = z.infer<typeof vendorCreationWizardSchema>
export type VendorSelfSubmitData = z.infer<typeof vendorSelfSubmitSchema>
