'use server'

import { z } from 'zod'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorRegistrationSchema } from '@/lib/validations/vendor-registration'
import { vendorService } from '@/lib/services/vendor.service'
import { parseVendorWizardFormData } from '@/lib/utils/vendor-wizard-form-parsing'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'

export type SubmitForUpdateResult =
  | { success: true; vendorId: string }
  | {
      success: false
      error: string
      fieldErrors?: Record<string, string[] | undefined>
    }

export async function submitForUpdate(
  vendorId: string,
  formData: FormData,
): Promise<SubmitForUpdateResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'You must be signed in to update a vendor.' }
  }

  if (!(await hasPermission(session.user.id, PERMISSIONS.VENDORS_UPDATE))) {
    return { success: false, error: 'You do not have permission to update vendors.' }
  }

  try {
    const snapshot = await vendorService.getVendorForUpdateForm(vendorId)

    const { raw, incomingBankAccountsRaw } = parseVendorWizardFormData(formData, snapshot)

    const validated = vendorRegistrationSchema.safeParse(raw)
    if (!validated.success) {
      return {
        success: false,
        error: 'Please correct the highlighted fields.',
        fieldErrors: z.flattenError(validated.error).fieldErrors,
      }
    }

    await vendorService.submitVendorUpdate(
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

    console.error('[submitForUpdate] unexpected error:', err)
    throw err
  }
}
