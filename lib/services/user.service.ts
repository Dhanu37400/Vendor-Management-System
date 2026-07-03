import 'server-only'
import type { Prisma } from '@prisma/client'
import { userRepository } from '@/lib/repositories/user.repository'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import type {
  ListUsersQuery,
  UserListFilters,
  UserListResult,
} from '@/types/user.types'

function buildWhere(filters: UserListFilters): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {}

  if (filters.roleId && filters.roleId !== 'all') {
    where.roleId = filters.roleId
  }

  if (filters.status === 'active') {
    where.isActive = true
  } else if (filters.status === 'inactive') {
    where.isActive = false
  }

  const searchTerm = filters.searchTerm?.trim()
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm, mode: 'insensitive' } },
      { email: { contains: searchTerm, mode: 'insensitive' } },
    ]
  }

  return where
}

export const userService = {
  async listUsersForAdmin(query: ListUsersQuery): Promise<UserListResult> {
    const where = buildWhere(query)
    const skip = (query.page - 1) * query.pageSize

    const [users, total] = await Promise.all([
      userRepository.findManyWithRole(where, { skip, take: query.pageSize }),
      userRepository.count(where),
    ])

    return {
      users,
      total,
      totalPages: Math.ceil(total / query.pageSize),
      currentPage: query.page,
      pageSize: query.pageSize,
    }
  },

  async toggleStatus(args: { userId: string; isActive: boolean; actorId: string }) {
    const oldUser = await userRepository.findById(args.userId)
    if (!oldUser) {
      throw new Error('User not found')
    }

    await userRepository.update(args.userId, { isActive: args.isActive })

    await logAudit({
      userId: args.actorId,
      action: AuditAction.Update,
      entityType: AuditEntity.User,
      entityId: args.userId,
      oldValues: { isActive: oldUser.isActive },
      newValues: { isActive: args.isActive },
      status: AuditStatus.Success,
    })

    return { success: true as const }
  },

  async updateRole(args: { userId: string; newRoleId: string; actorId: string }) {
    const oldUser = await userRepository.findById(args.userId)
    if (!oldUser) {
      throw new Error('User not found')
    }

    await userRepository.update(args.userId, { roleId: args.newRoleId })

    await logAudit({
      userId: args.actorId,
      action: AuditAction.Update,
      entityType: AuditEntity.User,
      entityId: args.userId,
      oldValues: { roleId: oldUser.roleId },
      newValues: { roleId: args.newRoleId },
      status: AuditStatus.Success,
    })

    return { success: true as const }
  },
}
