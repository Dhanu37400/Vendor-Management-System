import 'server-only'
import { Prisma } from '@prisma/client'
import { auditLogRepository } from '@/lib/repositories/audit-log.repository'
import type {
  AuditLogListFilters,
  AuditLogListResult,
  ListAuditLogsQuery,
} from '@/types/audit-log.types'

function buildWhere(f: AuditLogListFilters): Prisma.AuditLogWhereInput {
  const fieldConditions: Prisma.AuditLogWhereInput[] = []
  if (f.userId)     fieldConditions.push({ userId:     f.userId })
  if (f.actionType) fieldConditions.push({ actionType: f.actionType })
  if (f.entityType) fieldConditions.push({ entityType: f.entityType })
  if (f.entityId)   fieldConditions.push({ entityId:   f.entityId })
  if (f.status)     fieldConditions.push({ status:     f.status })

  const createdAt: Prisma.DateTimeFilter | undefined =
    f.dateFrom || f.dateTo
      ? {
          ...(f.dateFrom && { gte: f.dateFrom }),
          ...(f.dateTo && { lte: f.dateTo }),
        }
      : undefined

  const where: Prisma.AuditLogWhereInput = {}
  if (createdAt) where.createdAt = createdAt

  if (fieldConditions.length === 0) return where
  if (fieldConditions.length === 1) return { ...where, ...fieldConditions[0] }

  if (f.mode === 'OR') {
    where.OR = fieldConditions
  } else {
    Object.assign(where, ...fieldConditions)
  }
  return where
}

export const auditLogService = {
  async listAuditLogs(query: ListAuditLogsQuery): Promise<AuditLogListResult> {
    const where = buildWhere(query)
    const pageSize = Math.max(1, Math.min(100, query.pageSize))
    const skip = (Math.max(1, query.page) - 1) * pageSize

    const [logs, total] = await Promise.all([
      auditLogRepository.findManyWithUser(where, { skip, take: pageSize }),
      auditLogRepository.count(where),
    ])

    const totalPages = Math.max(1, Math.ceil(total / pageSize))

    return {
      logs,
      total,
      totalPages,
      currentPage: Math.max(1, query.page),
      pageSize,
    }
  },
}
