import { z } from 'zod'
import { vendorDocumentSchema } from '@/lib/constants/vendor-document-types'
import { getAllQuestions } from '@/lib/risk/risk-categorization'

const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/
const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/
const phoneRegex = /^\+?1?\d{9,15}$/

const riskAnswerSchema = z.union([z.literal(1), z.literal(2), z.literal(3)])
const riskAnswersSchema = z.record(z.string(), riskAnswerSchema)

export const contactSchema = z.object({
  contactName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phoneNumber: z.string().regex(phoneRegex, 'Invalid phone number'),
  isPrimary: z.boolean().default(false)
})

export const bankAccountSchema = z.object({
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
})

export const vendorRegistrationSchema = z.object({
  isGstCorporateTaxpayer: z.boolean().default(true),
  businessName: z.string().min(2, 'Business name is required'),
  natureOfBusiness: z.string().min(1, 'Nature of business is required'),
  gstNumber: z.string().optional(),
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
  website: z.string().url('Invalid URL format').optional().or(z.literal('')),
  isRegisteredMsme: z.boolean().default(false),
  msmeRegistrationNumber: z.string().optional(),
  msmeType: z.string().optional(),
  panNumber: z.string().regex(panRegex, 'Invalid PAN number'),
  msmeNumber: z.string().optional(),
  businessAddress: z.string().optional(),
  businessCity: z.string().optional(),
  businessState: z.string().optional(),
  businessPostalCode: z.string().optional(),
  companyEmail: z.string().email('Invalid email'),
  companyPhone: z.string().regex(phoneRegex, 'Invalid phone'),
  customerContact: z.string().min(1, 'Customer contact is required'),
  paymentFrequency: z.enum(['One-time', 'Recurring', 'Project-based'], { message: 'Select payment frequency' }),
  paygroup: z.enum(['NEFT', 'Standing Instruction', 'Cheque'], { message: 'Select paygroup' }),
  natureOfExperience: z.string().min(1, 'Nature of experience is required'),
  eInvoice: z.boolean(),

  isExistingKotakVendor:    z.boolean({ message: 'Select Yes or No for Kotak group vendor' }),
  kotakGroupCompanyId:      z.string().optional(),
  
  isRelatedToBroker:        z.boolean({ message: 'Select Yes or No for broker relation' }),
  brokerId:                 z.string().optional(),
  brokerName:               z.string().optional(),
  
  isRelatedToEmployee:      z.boolean({ message: 'Select Yes or No for employee relation' }),
  relatedEmployeeId:        z.string().optional(),
  relatedEmployeeName:      z.string().optional(),
  
  backgroundChecksPerformed: z.boolean({ message: 'Select Yes or No for background checks' }),
  backgroundChecksRemarks:   z.string().min(1, 'Background check remarks are required'),
  
  isVendorReferred:         z.boolean({ message: 'Select Yes or No for vendor referral' }),
  referredByEmployeeId:     z.string().optional(),
  referredByEmployeeName:   z.string().optional(),
  
  reasonForVendorSelection: z.string().min(1, 'Reason for vendor selection is required'),

  riskAssessmentAnswers: riskAnswersSchema.optional(),

  contacts: z.array(contactSchema).min(1, 'At least one contact is required'),
  bankAccounts: z.array(bankAccountSchema).min(1, 'At least one bank account is required'),
  documents: z.array(vendorDocumentSchema).optional()
}).refine(
  (data) => data.contacts.filter(c => c.isPrimary).length === 1,
  { message: 'Exactly one primary contact is required', path: ['contacts'] }
).superRefine((data, ctx) => {
  if (data.isExistingKotakVendor && !data.kotakGroupCompanyId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['kotakGroupCompanyId'],
      message: 'Select the Kotak group company',
    })
  }
  if (data.isRelatedToBroker && (!data.brokerId || !data.brokerName)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['brokerId'],
      message: 'Select the related broker',
    })
  }
  if (data.isRelatedToEmployee && (!data.relatedEmployeeId || !data.relatedEmployeeName)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['relatedEmployeeId'],
      message: 'Select the related employee',
    })
  }
  if (data.isVendorReferred && (!data.referredByEmployeeId || !data.referredByEmployeeName)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['referredByEmployeeId'],
      message: 'Select the referring employee',
    })
  }
  if (data.riskAssessmentAnswers !== undefined) {
    const requiredIds = getAllQuestions().map(q => q.id)
    const missing = requiredIds.filter(id => !data.riskAssessmentAnswers![id])
    if (missing.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['riskAssessmentAnswers'],
        message: `Missing risk answers: ${missing.join(', ')}`,
      })
    }
  }
})

export type VendorRegistrationInput = z.infer<typeof vendorRegistrationSchema>
export type ContactInput = z.infer<typeof contactSchema>
export type BankAccountInput = z.infer<typeof bankAccountSchema>
