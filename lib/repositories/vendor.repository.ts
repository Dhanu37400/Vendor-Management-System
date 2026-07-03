import 'server-only'
import { Prisma, type BankVerificationStatus } from '@prisma/client'
import { prisma } from '@/lib/db'

type Tx = Prisma.TransactionClient

const vendorDetailSelect = {
  id: true,
  businessName: true,
  natureOfBusiness: true,
  isGstCorporateTaxpayer: true,
  gstNumber: true,
  gstVerified: true,
  gstLegalName: true,
  gstTradeName: true,
  gstStatus: true,
  gstRegistrationDate: true,
  gstBusinessType: true,
  gstAddress: true,
  gstCity: true,
  gstState: true,
  gstPincode: true,
  panNumber: true,
  panHolderName: true,
  msmeNumber: true,
  msmeType: true,
  isRegisteredMsme: true,
  website: true,
  oracleVendorCode: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  profile: {
    include: {
      kotakGroupCompany: { select: { name: true } },
    },
  },
  bankAccounts: {
    include: {
      state: { select: { name: true } },
      bankMaster: { select: { name: true } },
    },
  },
  documents: {
    include: {
      documentType: { select: { name: true } },
      uploader: { select: { name: true, email: true } },
    },
    orderBy: { uploadedAt: 'desc' },
  },
} satisfies Prisma.VendorSelect

export type VendorDetail = Prisma.VendorGetPayload<{ select: typeof vendorDetailSelect }>

export const vendorRepository = {
  findDetailById: (id: string, tx?: Tx) =>
    (tx ?? prisma).vendor.findUnique({ where: { id }, select: vendorDetailSelect }),

  findManyByStatusWithLatestCompletedInvitation: (
    status: string,
    initiatorId: string,
    pagination: { skip: number; take: number },
  ) =>
    prisma.vendor.findMany({
      where: { status, initiatorId },
      include: {
        invitations: {
          where: { status: 'Completed' },
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.take,
    }),

  countByStatus: (status: string, initiatorId: string) =>
    prisma.vendor.count({ where: { status, initiatorId } }),

  findManyWithPanAndCounts: (
    where: Prisma.VendorWhereInput,
    pagination: { skip: number; take: number },
  ) =>
    prisma.vendor.findMany({
      where,
      include: {
        panEntity: true,
        _count: { select: { contacts: true, bankAccounts: true } },
      },
      orderBy: { businessName: 'asc' },
      skip: pagination.skip,
      take: pagination.take,
    }),

  count: (where: Prisma.VendorWhereInput) =>
    prisma.vendor.count({ where }),

  findByGstNumber: (gstNumber: string, tx?: Tx) =>
    (tx ?? prisma).vendor.findFirst({ where: { gstNumber } }),

  findManyByPanAndCodes: (
    pairs: Array<{ panNumber: string; oracleVendorCode: string }>,
  ) =>
    prisma.vendor.findMany({
      where: { OR: pairs },
      select: {
        id: true,
        panNumber: true,
        oracleVendorCode: true,
        status: true,
        businessName: true,
      },
    }),

  findManyByPanEntityId: (panEntityId: string) =>
    prisma.vendor.findMany({
      where: { panEntityId },
      include: {
        _count: { select: { invoices: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),

  createWithProfile: async (
    input: {
      vendor: Prisma.VendorUncheckedCreateInput
      profile: Omit<Prisma.VendorProfileUncheckedCreateInput, 'vendorId'>
    },
    tx?: Tx,
  ) => {
    const client = tx ?? prisma
    const created = await client.vendor.create({ data: input.vendor })
    await client.vendorProfile.create({
      data: { ...input.profile, vendorId: created.id },
    })
    return created
  },

  createContacts: (
    vendorId: string,
    contacts: Array<{
      contactName: string
      email: string
      phoneNumber: string
      isPrimary: boolean
    }>,
    tx?: Tx,
  ) =>
    (tx ?? prisma).vendorContact.createMany({
      data: contacts.map((c) => ({
        vendorId,
        contactName: c.contactName,
        email: c.email,
        phoneNumber: c.phoneNumber,
        isPrimary: c.isPrimary,
      })),
    }),

  createBankAccounts: (
    vendorId: string,
    accounts: Array<{
      bankMasterId?: string
      bankName: string
      accountNumber: string
      ifscCode: string
      accountHolderName: string
      accountType: string
      address?: string
      stateId?: string
      city?: string
      pinCode?: string
      crn?: string
      verificationStatus?: BankVerificationStatus
      verificationFavId?: string
      verificationFaId?: string
      verificationContactId?: string
      registeredName?: string | null
      nameMatchScore?: number | null
    }>,
    tx?: Tx,
  ) =>
    (tx ?? prisma).vendorBankAccount.createMany({
      data: accounts.map((account): Prisma.VendorBankAccountCreateManyInput => {
        const verifiedClientSide = account.verificationStatus === 'VERIFIED'
        return {
          vendorId,
          bankMasterId: account.bankMasterId || null,
          bankName: account.bankName,
          accountNumber: account.accountNumber,
          ifscCode: account.ifscCode,
          accountHolderName: account.accountHolderName,
          accountType: account.accountType,
          address: account.address || null,
          stateId: account.stateId || null,
          city: account.city || null,
          pinCode: account.pinCode || null,
          crn: account.crn || null,
          verificationStatus: account.verificationStatus ?? 'NOT_VERIFIED',
          razorpayFavId: account.verificationFavId || null,
          razorpayFaId: account.verificationFaId || null,
          razorpayContactId: account.verificationContactId || null,
          registeredName: account.registeredName ?? null,
          nameMatchScore: account.nameMatchScore ?? null,
          verifiedAt: verifiedClientSide ? new Date() : null,
          verificationAttemptCount: account.verificationFavId ? 1 : 0,
        }
      }),
    }),

  createDocuments: (
    vendorId: string,
    docs: Array<{
      documentTypeId: string
      url: string
      fileName: string
      fileSize: number
      mimeType: string
    }>,
    uploadedBy: string,
    tx?: Tx,
  ) =>
    (tx ?? prisma).vendorDocument.createMany({
      data: docs.map((d) => ({
        vendorId,
        documentTypeId: d.documentTypeId,
        documentUrl: d.url,
        fileName: d.fileName,
        fileSize: d.fileSize,
        mimeType: d.mimeType,
        uploadedBy,
      })),
    }),

  countBankAccounts: (vendorId: string) =>
    prisma.vendorBankAccount.count({ where: { vendorId } }),

  findForUpdateForm: (id: string) =>
    prisma.vendor.findUnique({
      where: { id },
      include: {
        profile: true,
        contacts: true,
        bankAccounts: true,
        documents: { include: { documentType: true } },
      },
    }),

  updateCore: (id: string, data: Prisma.VendorUncheckedUpdateInput, tx?: Tx) =>
    (tx ?? prisma).vendor.update({ where: { id }, data }),

  updateProfile: (
    vendorId: string,
    data: Prisma.VendorProfileUncheckedUpdateInput,
    tx?: Tx,
  ) => (tx ?? prisma).vendorProfile.update({ where: { vendorId }, data }),

  replaceContacts: async (
    vendorId: string,
    contacts: Array<{
      contactName: string
      email: string
      phoneNumber: string
      isPrimary: boolean
    }>,
    tx?: Tx,
  ) => {
    const client = tx ?? prisma
    await client.vendorContact.deleteMany({ where: { vendorId } })
    await client.vendorContact.createMany({
      data: contacts.map((c) => ({
        vendorId,
        contactName: c.contactName,
        email: c.email,
        phoneNumber: c.phoneNumber,
        isPrimary: c.isPrimary,
      })),
    })
  },

  replaceDocuments: async (
    vendorId: string,
    docs: Array<{
      documentTypeId: string
      url: string
      fileName: string
      fileSize: number
      mimeType: string
    }>,
    uploadedBy: string,
    tx?: Tx,
  ) => {
    const client = tx ?? prisma
    await client.vendorDocument.deleteMany({ where: { vendorId } })
    if (docs.length > 0) {
      await client.vendorDocument.createMany({
        data: docs.map((d) => ({
          vendorId,
          documentTypeId: d.documentTypeId,
          documentUrl: d.url,
          fileName: d.fileName,
          fileSize: d.fileSize,
          mimeType: d.mimeType,
          uploadedBy,
        })),
      })
    }
  },

  syncBankAccounts: async (
    vendorId: string,
    paired: Array<{
      id?: string
      data: {
        bankMasterId?: string
        bankName: string
        accountNumber: string
        ifscCode: string
        accountHolderName: string
        accountType: string
        address?: string
        stateId?: string
        city?: string
        pinCode?: string
        crn?: string
        verificationStatus?: BankVerificationStatus
        verificationFavId?: string
        verificationFaId?: string
        verificationContactId?: string
        registeredName?: string | null
        nameMatchScore?: number | null
      }
    }>,
    tx?: Tx,
  ) => {
    const client = tx ?? prisma
    const incomingIds = paired
      .map((p) => p.id)
      .filter((id): id is string => Boolean(id))

    await client.vendorBankAccount.deleteMany({
      where: { vendorId, id: { notIn: incomingIds } },
    })

    for (const entry of paired) {
      const acc = entry.data
      const verifiedClientSide = acc.verificationStatus === 'VERIFIED'
      const data = {
        bankMasterId: acc.bankMasterId || null,
        bankName: acc.bankName,
        accountNumber: acc.accountNumber,
        ifscCode: acc.ifscCode,
        accountHolderName: acc.accountHolderName,
        accountType: acc.accountType,
        address: acc.address || null,
        stateId: acc.stateId || null,
        city: acc.city || null,
        pinCode: acc.pinCode || null,
        crn: acc.crn || null,
        verificationStatus: acc.verificationStatus ?? 'NOT_VERIFIED',
        razorpayFavId: acc.verificationFavId || null,
        razorpayFaId: acc.verificationFaId || null,
        razorpayContactId: acc.verificationContactId || null,
        registeredName: acc.registeredName ?? null,
        nameMatchScore: acc.nameMatchScore ?? null,
        verifiedAt: verifiedClientSide ? new Date() : null,
      }
      if (entry.id) {
        await client.vendorBankAccount.update({ where: { id: entry.id }, data })
      } else {
        await client.vendorBankAccount.create({ data: { vendorId, ...data } })
      }
    }
  },
}
