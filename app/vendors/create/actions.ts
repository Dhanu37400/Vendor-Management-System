'use server'

import { z } from 'zod'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorRegistrationSchema } from '@/lib/validations/vendor-registration'
import { inviteVendorFromGSTSchema } from '@/lib/validations/vendor-creation-wizard'
import { vendorService } from '@/lib/services/vendor.service'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'

export type InviteVendorResult =
  | { success: true; vendorId: string; invitationId: string; invitationUrl: string }
  | {
      success: false
      error: string
      fieldErrors?: Record<string, string[] | undefined>
    }

export type CreateVendorResult =
  | { success: true; vendorId: string }
  | {
      success: false
      error: string
      fieldErrors?: Record<string, string[] | undefined>
    }

function parseInviteVendorFromGSTFormData(formData: FormData) {
  return {
    invitationEmail: formData.get('invitationEmail'),
    gstNumber: formData.get('gstNumber'),
    gstLegalName: formData.get('gstLegalName'),
    gstTradeName: formData.get('gstTradeName') || undefined,
    gstStatus: formData.get('gstStatus'),
    gstRegistrationDate: formData.get('gstRegistrationDate'),
    gstBusinessType: formData.get('gstBusinessType'),
    gstAddress: formData.get('gstAddress'),
    gstCity: formData.get('gstCity'),
    gstState: formData.get('gstState'),
    gstPincode: formData.get('gstPincode'),
    isGstCorporateTaxpayer: formData.get('isGstCorporateTaxpayer') === 'true',
    panNumber: formData.get('panNumber'),
    companyEmail: formData.get('companyEmail'),
    companyPhone: formData.get('companyPhone'),
    customerContact: formData.get('customerContact'),
    businessAddress: formData.get('businessAddress') || undefined,
    businessCity: formData.get('businessCity') || undefined,
    businessState: formData.get('businessState') || undefined,
    businessPostalCode: formData.get('businessPostalCode') || undefined,
    isRegisteredMsme: formData.get('isRegisteredMsme') === 'true',
    msmeRegistrationNumber: formData.get('msmeRegistrationNumber') || undefined,
    msmeType: (formData.get('msmeType') as string) || undefined,
    website: formData.get('website') || undefined,
  }
}

function parseCreateVendorFormData(formData: FormData) {
  return {
    isGstCorporateTaxpayer: formData.get('isGstCorporateTaxpayer') === 'true',
    businessName: (formData.get('businessName') as string) || (formData.get('gstLegalName') as string) || '',
    natureOfBusiness: formData.get('natureOfBusiness') as string,
    gstNumber: (formData.get('gstNumber') as string) || undefined,
    gstVerified: formData.get('gstVerified') === 'true',
    gstLegalName: (formData.get('gstLegalName') as string) || undefined,
    gstTradeName: (formData.get('gstTradeName') as string) || undefined,
    gstStatus: (formData.get('gstStatus') as string) || undefined,
    gstRegistrationDate: (formData.get('gstRegistrationDate') as string) || undefined,
    gstBusinessType: (formData.get('gstBusinessType') as string) || undefined,
    gstAddress: (formData.get('gstAddress') as string) || undefined,
    gstCity: (formData.get('gstCity') as string) || undefined,
    gstState: (formData.get('gstState') as string) || undefined,
    gstPincode: (formData.get('gstPincode') as string) || undefined,
    businessAddress:    (formData.get('businessAddress')    as string) || undefined,
    businessCity:       (formData.get('businessCity')       as string) || undefined,
    businessState:      (formData.get('businessState')      as string) || undefined,
    businessPostalCode: (formData.get('businessPostalCode') as string) || undefined,
    companyEmail:       formData.get('companyEmail')       as string,
    companyPhone:       formData.get('companyPhone')       as string,
    customerContact:    formData.get('customerContact')    as string,
    website: (formData.get('website') as string) || undefined,
    isRegisteredMsme: formData.get('isRegisteredMsme') === 'true',
    msmeRegistrationNumber: (formData.get('msmeRegistrationNumber') as string) || undefined,
    msmeType: (formData.get('msmeType') as string) || undefined,
    panNumber: formData.get('panNumber') as string,
    msmeNumber: (formData.get('msmeNumber') as string) || undefined,
    paymentFrequency: formData.get('paymentFrequency') as string,
    paygroup: formData.get('paygroup') as string,
    natureOfExperience: formData.get('natureOfExperience') as string,
    eInvoice: formData.get('eInvoice') === 'true',

    isExistingKotakVendor:       formData.get('isExistingKotakVendor') === 'true',
    kotakGroupCompanyId:         (formData.get('kotakGroupCompanyId') as string) || undefined,
    isRelatedToBroker:           formData.get('isRelatedToBroker') === 'true',
    brokerId:                    (formData.get('brokerId') as string) || undefined,
    brokerName:                  (formData.get('brokerName') as string) || undefined,
    isRelatedToEmployee:         formData.get('isRelatedToEmployee') === 'true',
    relatedEmployeeId:           (formData.get('relatedEmployeeId') as string) || undefined,
    relatedEmployeeName:         (formData.get('relatedEmployeeName') as string) || undefined,
    backgroundChecksPerformed:   formData.get('backgroundChecksPerformed') === 'true',
    backgroundChecksRemarks:     (formData.get('backgroundChecksRemarks') as string) || '',
    isVendorReferred:            formData.get('isVendorReferred') === 'true',
    referredByEmployeeId:        (formData.get('referredByEmployeeId') as string) || undefined,
    referredByEmployeeName:      (formData.get('referredByEmployeeName') as string) || undefined,
    reasonForVendorSelection:    (formData.get('reasonForVendorSelection') as string) || '',

    contacts: (() => {
      const raw = formData.get('contacts')
      const parsed = raw ? JSON.parse(raw as string) : []
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
      }
      const customerContact = formData.get('customerContact') as string
      const companyEmail = formData.get('companyEmail') as string
      const companyPhone = formData.get('companyPhone') as string
      if (customerContact && companyEmail && companyPhone) {
        return [{
          contactName: customerContact,
          email: companyEmail,
          phoneNumber: companyPhone,
          isPrimary: true,
        }]
      }
      return []
    })(),
    bankAccounts: JSON.parse(formData.get('bankAccounts') as string),
    documents: (() => {
      const raw = formData.get('documents')
      return raw ? JSON.parse(raw as string) : []
    })(),
    riskAssessmentAnswers: (() => {
      const raw = formData.get('riskAssessmentAnswers')
      if (!raw) return undefined
      try {
        const parsed = JSON.parse(raw as string)
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          return parsed
        }
        return undefined
      } catch {
        return undefined
      }
    })(),
  }
}

export async function inviteVendorFromGST(formData: FormData): Promise<InviteVendorResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'You must be signed in to invite a vendor.' }
  }

  if (!(await hasPermission(session.user.id, PERMISSIONS.VENDORS_CREATE))) {
    return { success: false, error: 'You do not have permission to invite vendors.' }
  }

  const parsed = inviteVendorFromGSTSchema.safeParse(parseInviteVendorFromGSTFormData(formData))
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please correct the highlighted fields.',
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    }
  }

  try {
    const result = await vendorService.inviteFromGST(parsed.data, { userId: session.user.id })
    return { success: true, ...result }
  } catch (err) {
    if (
      err instanceof NotFoundError ||
      err instanceof ConflictError ||
      err instanceof ValidationError
    ) {
      return { success: false, error: err.message }
    }
    console.error('[inviteVendorFromGST] unexpected error:', err)
    throw err
  }
}

export async function createVendorByEmployee(
  formData: FormData,
): Promise<CreateVendorResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'You must be signed in to create a vendor.' }
  }

  if (!(await hasPermission(session.user.id, PERMISSIONS.VENDORS_CREATE))) {
    return { success: false, error: 'You do not have permission to create vendors.' }
  }

  const validated = vendorRegistrationSchema.safeParse(parseCreateVendorFormData(formData))
  if (!validated.success) {
    return {
      success: false,
      error: 'Please correct the highlighted fields.',
      fieldErrors: z.flattenError(validated.error).fieldErrors,
    }
  }

  try {
    const result = await vendorService.createByEmployee(validated.data, { userId: session.user.id })
    return { success: true, vendorId: result.vendorId }
  } catch (err) {
    if (
      err instanceof NotFoundError ||
      err instanceof ConflictError ||
      err instanceof ValidationError
    ) {
      return { success: false, error: err.message }
    }
    console.error('[createVendorByEmployee] unexpected error:', err)
    throw err
  }
}
