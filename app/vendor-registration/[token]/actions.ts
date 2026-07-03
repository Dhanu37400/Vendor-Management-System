'use server'

import { z } from 'zod'
import { vendorService } from '@/lib/services/vendor.service'
import { vendorSelfSubmitSchema } from '@/lib/validations/vendor-creation-wizard'
import { parseVendorSelfRegistrationFormData } from '@/lib/utils/vendor-self-registration-form-parsing'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'

export type SubmitVendorRegistrationResult =
  | { success: true }
  | {
      success: false
      error: string
      fieldErrors?: Record<string, string[] | undefined>
    }

export type SaveVendorRegistrationDraftResult =
  | { success: true }
  | { success: false; error: string }

export async function submitVendorRegistration(
  token: string,
  formData: FormData,
): Promise<SubmitVendorRegistrationResult> {
  const { raw } = parseVendorSelfRegistrationFormData(formData)

  const validated = vendorSelfSubmitSchema.safeParse(raw)
  if (!validated.success) {
    return {
      success: false,
      error: 'Please correct the highlighted fields.',
      fieldErrors: z.flattenError(validated.error).fieldErrors,
    }
  }

  try {
    await vendorService.submitSelfRegistration(token, validated.data)
    return { success: true }
  } catch (err) {
    if (
      err instanceof NotFoundError ||
      err instanceof ConflictError ||
      err instanceof ValidationError
    ) {
      return { success: false, error: err.message }
    }
    console.error('[submitVendorRegistration] unexpected error:', err)
    throw err
  }
}

/**
 * Saves an in-progress draft of the wizard (banks/paygroup/documents/MSME) so the vendor
 * can resume later. Reuses the same FormData parsing as submit so the saved keys match,
 * but deliberately skips strict validation — partial/unverified data is allowed.
 */
export async function saveVendorRegistrationDraft(
  token: string,
  formData: FormData,
): Promise<SaveVendorRegistrationDraftResult> {
  const { raw } = parseVendorSelfRegistrationFormData(formData)

  try {
    await vendorService.saveSelfRegistrationDraft(token, raw)
    return { success: true }
  } catch (err) {
    if (
      err instanceof NotFoundError ||
      err instanceof ConflictError ||
      err instanceof ValidationError
    ) {
      return { success: false, error: err.message }
    }
    console.error('[saveVendorRegistrationDraft] unexpected error:', err)
    throw err
  }
}
