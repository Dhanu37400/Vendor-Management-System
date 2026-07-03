import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

type Tx = Prisma.TransactionClient

export const roleRepository = {
  findAll: () =>
    prisma.role.findMany({ orderBy: { name: 'asc' } }),

  findByName: (name: string, tx?: Tx) =>
    (tx ?? prisma).role.findFirst({ where: { name } }),
}
