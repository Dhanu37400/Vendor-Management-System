import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

type Tx = Prisma.TransactionClient

export const userRepository = {
  findById: (id: string) =>
    prisma.user.findUnique({ where: { id } }),

  findByEmail: (email: string, tx?: Tx) =>
    (tx ?? prisma).user.findUnique({ where: { email } }),

  findManyWithRole: (
    where: Prisma.UserWhereInput,
    pagination: { skip: number; take: number },
  ) =>
    prisma.user.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      include: { userRole: true },
      orderBy: { name: 'asc' },
    }),

  count: (where: Prisma.UserWhereInput) =>
    prisma.user.count({ where }),

  create: (
    data: Prisma.UserUncheckedCreateInput,
    tx?: Tx,
  ) => (tx ?? prisma).user.create({ data }),

  update: (
    id: string,
    data: Prisma.UserUpdateInput | Prisma.UserUncheckedUpdateInput,
  ) =>
    prisma.user.update({ where: { id }, data }),
}
