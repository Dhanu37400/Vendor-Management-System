import { z } from 'zod'

// Canonical names used by the registration wizard. Must match DocumentType.name
// values seeded in prisma/seed.ts.
export const VENDOR_REGISTRATION_DOCUMENT_NAMES = [
  'Aadhar Card',
  'PAN Card',
  'PAN-Aadhar Linking Document',
  'Company Certificate',
  'Cancelled Cheque',
  'MSME No-Declaration',
  'Others',
] as const

export type VendorRegistrationDocumentName =
  (typeof VENDOR_REGISTRATION_DOCUMENT_NAMES)[number]

// Per-name UI helper text. Keyed by canonical name.
export const VENDOR_DOCUMENT_HELPER: Record<VendorRegistrationDocumentName, string> = {
  'Aadhar Card':                 'PDF/JPG/PNG, max 10 MB',
  'PAN Card':                    'PDF/JPG/PNG, max 10 MB',
  'PAN-Aadhar Linking Document': 'PDF only, max 10 MB',
  'Company Certificate':         'PDF only, max 10 MB',
  'Cancelled Cheque':            'PDF/JPG/PNG, max 10 MB',
  'MSME No-Declaration':         'PDF only, max 10 MB',
  'Others':                      'PDF/JPG/PNG, max 10 MB',
}

// Effective "is this document required?" decision, combining the DB flag with
// the cross-field rule that "MSME No-Declaration" is mandatory whenever the
// vendor's MSME registration has not been verified (covers both not-registered
// and registered-but-unverified cases).
export function isVendorDocumentMandatory(
  doc: { name: string; isMandatory: boolean },
  ctx: { msmeVerified?: boolean },
): boolean {
  if (doc.name === 'MSME No-Declaration') {
    return !ctx.msmeVerified
  }
  return doc.isMandatory
}

// Wire-format Zod schema for one document in the wizard's submit payload.
// The UI sends documentTypeId (not the name) so the server can persist directly.
export const vendorDocumentSchema = z.object({
  documentTypeId: z.string().min(1),
  url:            z.string().url(),
  fileName:       z.string().min(1),
  fileSize:       z.number().int().nonnegative(),
  mimeType:       z.string().min(1),
})

export type VendorDocumentPayload = z.infer<typeof vendorDocumentSchema>
