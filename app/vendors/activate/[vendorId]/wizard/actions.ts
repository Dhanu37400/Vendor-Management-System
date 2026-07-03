'use server'

import { z } from 'zod'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorRegistrationSchema } from '@/lib/validations/vendor-registration'
import { vendorService } from '@/lib/services/vendor.service'
import { parseVendorWizardFormData } from '@/lib/utils/vendor-wizard-form-parsing'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'

export type SubmitForActivationResult =
  | { success: true; vendorId: string }
  | {
      success: false
      error: string
      fieldErrors?: Record<string, string[] | undefined>
    }

export async function submitForActivation(
  vendorId: string,
  formData: FormData,
): Promise<SubmitForActivationResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'You must be signed in to activate a vendor.' }
  }

  if (!(await hasPermission(session.user.id, PERMISSIONS.VENDORS_APPROVE))) {
    return { success: false, error: 'You do not have permission to activate vendors.' }
  }

  try {
    const snapshot = await vendorService.getVendorForActivationForm(vendorId)

    const { raw, incomingBankAccountsRaw } = parseVendorWizardFormData(formData, snapshot)

    const validated = vendorRegistrationSchema.safeParse(raw)
    if (!validated.success) {
      return {
        success: false,
        error: 'Please correct the highlighted fields.',
        fieldErrors: z.flattenError(validated.error).fieldErrors,
      }
    }

    await vendorService.submitVendorActivation(
      vendorId,
      validated.data,
      incomingBankAccountsRaw,
      { userId: session.user.id },
    )
    return { success: true, vendorId }
  } catch (err) {
    if (err instanceof ValidationError && err.message === 'All risk questions must be answered') {
      return {
        success: false,
        error: err.message,
        fieldErrors: { riskAssessmentAnswers: [err.message] },
      }
    }

    if (
      err instanceof NotFoundError ||
      err instanceof ConflictError ||
      err instanceof ValidationError
    ) {
      return { success: false, error: err.message }
    }

    console.error('[submitForActivation] unexpected error:', err)
    throw err
  }
}
