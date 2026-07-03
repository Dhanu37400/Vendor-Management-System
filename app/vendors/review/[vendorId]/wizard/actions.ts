'use server'

import { z } from 'zod'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorRegistrationSchema } from '@/lib/validations/vendor-registration'
import { vendorService } from '@/lib/services/vendor.service'
import { parseVendorWizardFormData } from '@/lib/utils/vendor-wizard-form-parsing'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'

export type UpdateVendorFromReviewResult =
  | { success: true; vendorId: string }
  | {
      success: false
      error: string
      fieldErrors?: Record<string, string[] | undefined>
    }

export async function updateVendorFromReview(
  vendorId: string,
  formData: FormData,
): Promise<UpdateVendorFromReviewResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'You must be signed in to review a vendor.' }
  }

  if (!(await hasPermission(session.user.id, PERMISSIONS.VENDORS_APPROVE))) {
    return { success: false, error: 'You do not have permission to review vendors.' }
  }

  try {
    const snapshot = await vendorService.getVendorForReviewForm(vendorId)

    const { raw } = parseVendorWizardFormData(formData, snapshot)

    const validated = vendorRegistrationSchema.safeParse(raw)
    if (!validated.success) {
      return {
        success: false,
        error: 'Please correct the highlighted fields.',
        fieldErrors: z.flattenError(validated.error).fieldErrors,
      }
    }

    await vendorService.submitVendorReviewUpdate(
      vendorId,
      validated.data,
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

    console.error('[updateVendorFromReview] unexpected error:', err)
    throw err
  }
}
