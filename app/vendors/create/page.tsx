import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorService } from '@/lib/services/vendor.service'
import { VENDOR_REGISTRATION_DOCUMENT_NAMES } from '@/lib/constants/vendor-document-types'
import { VendorCreationWizard } from '@/components/vendor/wizard/vendor-creation-wizard'
import { createVendorByEmployee } from './actions'
import { H1, Body } from '@/components/ui/typography'

export default async function CreateVendorPage() {
  await requirePermission(PERMISSIONS.VENDORS_CREATE)

  const documentTypes = await vendorService.listRegistrationDocumentTypes()

  if (documentTypes.length < VENDOR_REGISTRATION_DOCUMENT_NAMES.length) {
    console.warn(
      '[vendor-create] Missing document types in DB. Run `npx prisma db seed`. Found:',
      documentTypes.map((d) => d.name),
    )
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <H1>Create New Vendor</H1>
        <Body>
          Complete the multi-step wizard to register a new vendor
        </Body>
      </div>

      <VendorCreationWizard
        documentTypes={documentTypes}
        onSubmit={createVendorByEmployee}
        successParam="vendor_created"
      />
    </div>
  )
}
