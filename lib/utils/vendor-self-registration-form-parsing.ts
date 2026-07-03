import 'server-only'

export interface ParsedVendorSelfRegistrationFormData {
  raw: Record<string, unknown>
}

export function parseVendorSelfRegistrationFormData(
  formData: FormData,
): ParsedVendorSelfRegistrationFormData {
  const documentsRaw = formData.get('documents')
  return {
    raw: {
      bankAccounts: JSON.parse((formData.get('bankAccounts') as string) || '[]'),
      paygroup: formData.get('paygroup'),
      natureOfBusiness: formData.get('natureOfBusiness'),
      natureOfExperience: formData.get('natureOfExperience'),
      eInvoice: formData.get('eInvoice') === 'true',
      isRegisteredMsme: formData.get('isRegisteredMsme') === 'true',
      msmeRegistrationNumber:
        (formData.get('msmeRegistrationNumber') as string) || undefined,
      msmeType: (formData.get('msmeType') as string) || undefined,
      // Client-only UI flag (whether the vendor verified their own Udyam number). Not
      // used by the strict submit schema (Zod strips it), but persisted in the draft
      // snapshot so the "Verified" state survives a save/resume.
      msmeVerified: formData.get('msmeVerified') === 'true',
      documents: documentsRaw ? JSON.parse(documentsRaw as string) : [],
    },
  }
}
