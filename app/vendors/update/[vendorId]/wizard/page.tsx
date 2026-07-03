import { notFound, redirect } from 'next/navigation'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorService } from '@/lib/services/vendor.service'
import { NotFoundError, ConflictError } from '@/lib/services/errors'
import { VendorCreationWizard } from '@/components/vendor/wizard/vendor-creation-wizard'
import { submitForUpdate } from './actions'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import { H1, Body } from '@/components/ui/typography'

type WizardBankAccount = NonNullable<VendorCreationWizardData['bankAccounts']>[number] & {
  id?: string
  verificationStatus?: string
  verificationFavId?: string
  verificationFaId?: string
  verificationContactId?: string
  registeredName?: string | null
  nameMatchScore?: number | null
}

export default async function VendorUpdateWizardPage({
  params,
}: {
  params: Promise<{ vendorId: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_UPDATE)
  const { vendorId } = await params

  let vendor: Awaited<ReturnType<typeof vendorService.getVendorForUpdateForm>>
  try {
    vendor = await vendorService.getVendorForUpdateForm(vendorId)
  } catch (err) {
    if (err instanceof NotFoundError) notFound()
    if (err instanceof ConflictError) {
      redirect(`/vendors/${vendorId}?error=${encodeURIComponent(err.message)}`)
    }
    throw err
  }

  const documentTypes = await vendorService.listRegistrationDocumentTypes()

  const initialData: Partial<VendorCreationWizardData> = {
    isGstCorporateTaxpayer: vendor.isGstCorporateTaxpayer ?? true,
    gstNumber: vendor.gstNumber ?? '',
    gstVerified: vendor.gstVerified,
    gstLegalName: vendor.gstLegalName ?? '',
    gstTradeName: vendor.gstTradeName ?? '',
    gstStatus: vendor.gstStatus ?? '',
    gstRegistrationDate: vendor.gstRegistrationDate?.toISOString() ?? '',
    gstBusinessType: vendor.gstBusinessType ?? '',
    gstAddress: vendor.gstAddress ?? '',
    gstCity: vendor.gstCity ?? '',
    gstState: vendor.gstState ?? '',
    gstPincode: vendor.gstPincode ?? '',
    panNumber: vendor.panNumber,
    isRegisteredMsme: vendor.isRegisteredMsme,
    msmeRegistrationNumber: vendor.msmeNumber ?? '',
    msmeType: (vendor.msmeType as 'MICRO' | 'SMALL' | 'MEDIUM' | undefined) ?? undefined,
    msmeVerified: vendor.isRegisteredMsme && !!vendor.msmeNumber,
    website: vendor.website ?? '',
    businessAddress: vendor.profile?.businessAddress ?? '',
    businessCity: vendor.profile?.businessCity ?? '',
    businessState: vendor.profile?.businessState ?? '',
    businessPostalCode: vendor.profile?.businessPostalCode ?? '',
    companyEmail: vendor.profile?.companyEmail ?? '',
    companyPhone: vendor.profile?.companyPhone ?? '',
    customerContact: vendor.profile?.customerContact ?? '',
    bankAccounts: vendor.bankAccounts.map<WizardBankAccount>((b) => ({
      id: b.id,
      bankMasterId: b.bankMasterId ?? '',
      bankName: b.bankName,
      accountNumber: b.accountNumber,
      ifscCode: b.ifscCode,
      accountHolderName: b.accountHolderName,
      accountType: (b.accountType ?? 'Current') as 'Current' | 'Savings',
      address: b.address ?? '',
      stateId: b.stateId ?? '',
      city: b.city ?? '',
      pinCode: b.pinCode ?? '',
      crn: b.crn ?? '',
      verificationStatus: b.verificationStatus ?? undefined,
      verificationFavId: b.razorpayFavId ?? undefined,
      verificationFaId: b.razorpayFaId ?? undefined,
      verificationContactId: b.razorpayContactId ?? undefined,
      registeredName: b.registeredName ?? null,
      nameMatchScore: b.nameMatchScore ?? null,
    })),
    paygroup: (vendor.profile?.paygroup as 'NEFT' | 'Standing Instruction' | 'Cheque' | undefined) ?? undefined,
    natureOfBusiness: vendor.natureOfBusiness ?? '',
    natureOfExperience: vendor.profile?.natureOfExperience ?? '',
    eInvoice: vendor.profile?.eInvoice ?? false,
    paymentFrequency:
      (vendor.profile?.paymentFrequency as 'One-time' | 'Recurring' | 'Project-based' | undefined) ??
      undefined,
    isExistingKotakVendor: vendor.profile?.isExistingKotakVendor ?? false,
    kotakGroupCompanyId: vendor.profile?.kotakGroupCompanyId ?? '',
    isRelatedToBroker: vendor.profile?.isRelatedToBroker ?? false,
    brokerId: vendor.profile?.brokerId ?? '',
    brokerName: vendor.profile?.brokerName ?? '',
    isRelatedToEmployee: vendor.profile?.isRelatedToEmployee ?? false,
    relatedEmployeeId: vendor.profile?.relatedEmployeeId ?? '',
    relatedEmployeeName: vendor.profile?.relatedEmployeeName ?? '',
    backgroundChecksPerformed: vendor.profile?.backgroundChecksPerformed ?? false,
    backgroundChecksRemarks: vendor.profile?.backgroundChecksRemarks ?? '',
    isVendorReferred: vendor.profile?.isVendorReferred ?? false,
    referredByEmployeeId: vendor.profile?.referredByEmployeeId ?? '',
    referredByEmployeeName: vendor.profile?.referredByEmployeeName ?? '',
    reasonForVendorSelection: vendor.profile?.reasonForVendorSelection ?? '',
    documents: vendor.documents.map((d) => ({
      documentTypeId: d.documentTypeId,
      url: d.documentUrl,
      fileName: d.fileName,
      fileSize: d.fileSize,
      mimeType: d.mimeType,
    })),
    riskAssessmentAnswers:
      vendor.profile?.riskAssessmentAnswers &&
      typeof vendor.profile.riskAssessmentAnswers === 'object'
        ? (vendor.profile.riskAssessmentAnswers as Record<string, 1 | 2 | 3>)
        : undefined,
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <H1>Update Vendor</H1>
        <Body>
          Edit any field except GST and submit for re-approval. The GST number cannot be changed. Vendor: {vendor.businessName}
        </Body>
      </div>

      <VendorCreationWizard
        documentTypes={documentTypes}
        initialData={initialData}
        vendorId={vendor.id}
        readOnlySteps={[]}
        gstNumberReadOnly
        hideGstVerifyButton
        onSubmit={submitForUpdate.bind(null, vendor.id)}
      />
    </div>
  )
}
