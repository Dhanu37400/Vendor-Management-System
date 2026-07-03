import 'server-only'
import { prisma } from '@/lib/db'
import { VENDOR_REGISTRATION_DOCUMENT_NAMES } from '@/lib/constants/vendor-document-types'

export const documentTypeRepository = {
  listVendorRegistrationDocumentTypes: () =>
    prisma.documentType.findMany({
      where: {
        isActive: true,
        name: { in: [...VENDOR_REGISTRATION_DOCUMENT_NAMES] },
      },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true, isMandatory: true },
    }),
}
