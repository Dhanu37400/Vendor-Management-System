import 'server-only'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

export const panEntityRepository = {
  findByPanNumber: (panNumber: string) =>
    prisma.panEntity.findUnique({ where: { panNumber } }),

  create: (data: { panNumber: string; panHolderName: string; entityType: string }) =>
    prisma.panEntity.create({ data }),

  findManyWithVendorCount: (
    where: Prisma.PanEntityWhereInput,
    pagination: { skip: number; take: number },
  ) =>
    prisma.panEntity.findMany({
      where,
      include: {
        _count: { select: { vendors: true } },
      },
      orderBy: { panHolderName: 'asc' },
      skip: pagination.skip,
      take: pagination.take,
    }),

  count: (where: Prisma.PanEntityWhereInput) =>
    prisma.panEntity.count({ where }),

  findByIdWithPaginatedVendors: (
    id: string,
    pagination: { skip: number; take: number },
  ) =>
    prisma.panEntity.findUnique({
      where: { id },
      include: {
        vendors: {
          include: {
            _count: {
              select: {
                invoices: true,
                contacts: true,
                bankAccounts: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        },
      },
    }),
}
