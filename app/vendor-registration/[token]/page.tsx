import Image from 'next/image'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { vendorService } from '@/lib/services/vendor.service'
import { documentTypeRepository } from '@/lib/repositories/document-type.repository'
import { VENDOR_REGISTRATION_DOCUMENT_NAMES } from '@/lib/constants/vendor-document-types'
import { VendorRegistrationWizard } from './_components/vendor-registration-wizard'
import type { LockedVendorData } from './_components/locked-vendor-data'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'

type InvalidKind =
  | 'invalid_token'
  | 'missing_gst'
  | 'no_vendor_id'
  | 'draft_not_found'
  | 'already_submitted'

const INVALID_INVITATION_COPY: Record<
  InvalidKind,
  { title: string; description: (reason?: string) => string }
> = {
  invalid_token: {
    title: 'Invalid or Expired Link',
    description: (reason) => reason || 'Please request a new invitation.',
  },
  missing_gst: {
    title: 'Invalid Invitation',
    description: () =>
      'This invitation is missing verified GST details. Please contact the employee who sent this link.',
  },
  no_vendor_id: {
    title: 'Invalid Invitation',
    description: () =>
      'This invitation is not linked to a draft vendor record. Please contact the employee who sent this link.',
  },
  draft_not_found: {
    title: 'Invalid Invitation',
    description: () =>
      'The draft vendor record for this invitation could not be found.',
  },
  already_submitted: {
    title: 'Already Submitted',
    description: () => 'This vendor registration has already been submitted.',
  },
}

function InvalidInvitationCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}

export default async function VendorRegistrationPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params

  const result = await vendorService.getDraftVendorForRegistration(token)
  if (!result.ok) {
    const copy = INVALID_INVITATION_COPY[result.kind]
    return <InvalidInvitationCard title={copy.title} description={copy.description(result.reason)} />
  }

  const { invitation, vendor: draft } = result
  const documentTypes = await documentTypeRepository.listVendorRegistrationDocumentTypes()

  const lockedData: LockedVendorData = {
    gstNumber: invitation.gstNumber!,
    gstLegalName: invitation.gstLegalName!,
    gstTradeName: invitation.gstTradeName,
    gstStatus: invitation.gstStatus!,
    gstRegistrationDate: invitation.gstRegistrationDate!.toISOString(),
    gstBusinessType: invitation.gstBusinessType!,
    gstAddress: invitation.gstAddress!,
    gstCity: invitation.gstCity!,
    gstState: invitation.gstState!,
    gstPincode: invitation.gstPincode!,
    gstVerifiedAt: invitation.gstVerifiedAt,
    isGstCorporateTaxpayer: draft.isGstCorporateTaxpayer,
    panNumber: draft.panNumber,
    panHolderName: draft.panHolderName,
    businessName: draft.businessName,
    website: draft.website,
    isRegisteredMsme: draft.isRegisteredMsme,
    msmeNumber: draft.msmeNumber,
    msmeType: draft.msmeType as 'MICRO' | 'SMALL' | 'MEDIUM' | null,
    businessAddress: draft.profile!.businessAddress,
    businessCity: draft.profile!.businessCity,
    businessState: draft.profile!.businessState,
    businessPostalCode: draft.profile!.businessPostalCode,
    companyEmail: draft.profile!.companyEmail!,
    companyPhone: draft.profile!.companyPhone!,
    customerContact: draft.profile!.customerContact!,
  }

  if (documentTypes.length < VENDOR_REGISTRATION_DOCUMENT_NAMES.length) {
    console.warn(
      '[vendor-self-register] Missing document types in DB. Run `npx prisma db seed`. Found:',
      documentTypes.map((d) => d.name),
    )
  }

  return (
    <div className="min-h-screen p-4 md:p-8 bg-gray-50">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8 flex items-center gap-4">
          <Image
            src="/kotak-logo.png"
            alt="Kotak Mutual Fund"
            width={300}
            height={80}
            className="h-16 w-auto"
            priority
          />
          <div>
            <h1 className="text-3xl font-bold">Vendor Registration</h1>
            <p className="text-muted-foreground">
              Complete the multi-step form to register as a vendor
            </p>
          </div>
        </header>
        <VendorRegistrationWizard
          token={token}
          lockedData={lockedData}
          documentTypes={documentTypes}
          savedDraft={
            (draft.profile!.registrationDraft as Partial<VendorCreationWizardData> | null) ??
            null
          }
        />
      </div>
    </div>
  )
}
