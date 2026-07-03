import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

const pendingUpdateInclude = {
  user: { select: { name: true, email: true } },
} satisfies Prisma.AuditLogInclude

export type PendingVendorUpdateAudit = Prisma.AuditLogGetPayload<{
  include: typeof pendingUpdateInclude
}>

export const auditLogListInclude = {
  user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.AuditLogInclude

export type AuditLogListItem = Prisma.AuditLogGetPayload<{
  include: typeof auditLogListInclude
}>

export const auditLogRepository = {
  findLatestPendingVendorUpdate: (vendorId: string) =>
    prisma.auditLog.findFirst({
      where: {
        entityType: 'VENDOR',
        entityId: vendorId,
        actionType: 'UPDATE',
        status: 'Success',
        metadata: { path: ['updateRequestedFromActive'], equals: true },
        NOT: { newValues: { equals: Prisma.JsonNull } },
      },
      orderBy: { createdAt: 'desc' },
      include: pendingUpdateInclude,
    }),

  findManyWithUser: (
    where: Prisma.AuditLogWhereInput,
    pagination: { skip: number; take: number },
  ) =>
    prisma.auditLog.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: 'desc' },
      include: auditLogListInclude,
    }),

  count: (where: Prisma.AuditLogWhereInput) =>
    prisma.auditLog.count({ where }),
}
