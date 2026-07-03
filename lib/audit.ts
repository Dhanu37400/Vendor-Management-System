import { prisma } from './db'

interface AuditLogInput {
  // Nullable for system-originated actions (no end user). The audit_logs.user_id column
  // is nullable with an optional FK, so passing null/undefined is valid; passing a
  // non-existent id (e.g. 'system') violates the foreign key.
  userId?: string | null
  action: string
  entityType: string
  entityId?: string
  status: 'Success' | 'Failure'
  metadata?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
}

export async function logAudit(input: AuditLogInput) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        actionType: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        status: input.status,
        metadata: input.metadata as any,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        oldValues: input.oldValues as any,
        newValues: input.newValues as any,
      }
    })
  } catch (error) {
    console.error('Failed to log audit:', error)
  }
}
