import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { VENDOR_INVITATION_STATUS, type VendorInvitationStatus } from '@/lib/vendor/vendor-invitation-status'

type Tx = Prisma.TransactionClient

export const vendorInvitationRepository = {
  findActivePendingByEmail: (email: string, tx?: Tx) =>
    (tx ?? prisma).vendorInvitation.findFirst({
      where: { email, status: VENDOR_INVITATION_STATUS.PENDING, expiresAt: { gt: new Date() } },
    }),

  createForVendor: (
    data: Prisma.VendorInvitationUncheckedCreateInput,
    tx?: Tx,
  ) => (tx ?? prisma).vendorInvitation.create({ data }),

  findByToken: (token: string, tx?: Tx) =>
    (tx ?? prisma).vendorInvitation.findUnique({ where: { token } }),

  markCompleted: (token: string, tx?: Tx) =>
    (tx ?? prisma).vendorInvitation.update({
      where: { token },
      data: { status: VENDOR_INVITATION_STATUS.COMPLETED, submittedAt: new Date() },
    }),

  findManyWithVendor: (pagination: { skip: number; take: number; status?: VendorInvitationStatus }) =>
    prisma.vendorInvitation.findMany({
      where: pagination.status ? { status: pagination.status } : undefined,
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.take,
      include: { vendor: true },
    }),

  count: (filter?: { status?: VendorInvitationStatus }) =>
    prisma.vendorInvitation.count({
      where: filter?.status ? { status: filter.status } : undefined,
    }),
}
