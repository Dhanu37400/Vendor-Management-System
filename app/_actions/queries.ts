'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { PERMISSIONS } from '@/lib/auth/permissions'
import {
  createQuerySchema,
  replyQuerySchema,
  closeQuerySchema,
  reopenQuerySchema,
  type CreateQueryInput,
  type ReplyQueryInput,
  type CloseQueryInput,
  type ReopenQueryInput,
} from '@/lib/validations/query'

type Ok<T> = { ok: true } & T
type Err = { ok: false; error: string }
type Result<T> = Ok<T> | Err

export async function createQuery(input: CreateQueryInput): Promise<Result<{ queryId: string }>> {
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Unauthorised' }

  const allowed = await hasPermission(session.user.id, PERMISSIONS.QUERIES_CREATE)
  if (!allowed) {
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryCreated,
      entityType: AuditEntity.VendorQuery,
      status: AuditStatus.Failure,
      metadata: { reason: 'permission_denied', vendorId: input?.vendorId },
    })
    return { ok: false, error: 'You do not have permission to raise queries' }
  }

  const parsed = createQuerySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }
  const data = parsed.data

  const vendor = await prisma.vendor.findUnique({
    where: { id: data.vendorId },
    select: { id: true, initiatorId: true },
  })
  if (!vendor) return { ok: false, error: 'Vendor not found' }

  const initiatorId = vendor.initiatorId
  if (initiatorId === session.user.id) {
    return { ok: false, error: 'You cannot raise a query against a vendor you initiated' }
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const q = await tx.vendorQuery.create({
        data: {
          vendorId: data.vendorId,
          subject: data.subject,
          category: data.category,
          fieldRef: data.fieldRef ? data.fieldRef : null,
          priority: data.priority,
          status: 'OPEN',
          createdBy: session.user.id,
          raisedToId: initiatorId,
        },
      })
      await tx.vendorQueryMessage.create({
        data: {
          queryId: q.id,
          authorId: session.user.id,
          body: data.body,
          messageType: 'INITIAL',
        },
      })
      return q
    })

    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryCreated,
      entityType: AuditEntity.VendorQuery,
      entityId: created.id,
      status: AuditStatus.Success,
      metadata: {
        vendorId: data.vendorId,
        raisedToId: initiatorId,
        priority: data.priority,
        category: data.category,
      },
    })

    revalidatePath(`/vendors/${data.vendorId}`, 'page')
    revalidatePath('/dashboard', 'page')

    return { ok: true, queryId: created.id }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create query'
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryCreated,
      entityType: AuditEntity.VendorQuery,
      status: AuditStatus.Failure,
      metadata: { error: msg, vendorId: data.vendorId },
    })
    return { ok: false, error: msg }
  }
}

export async function replyToQuery(input: ReplyQueryInput): Promise<Result<{ newStatus: string }>> {
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Unauthorised' }

  const allowed = await hasPermission(session.user.id, PERMISSIONS.QUERIES_REPLY)
  if (!allowed) {
    return { ok: false, error: 'You do not have permission to reply to queries' }
  }

  const parsed = replyQuerySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }
  const { queryId, body } = parsed.data

  const query = await prisma.vendorQuery.findUnique({ where: { id: queryId } })
  if (!query) return { ok: false, error: 'Query not found' }
  if (query.status === 'CLOSED') return { ok: false, error: 'Query is closed' }

  const isCreator = query.createdBy === session.user.id
  const isRecipient = query.raisedToId === session.user.id
  if (!isCreator && !isRecipient) {
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryReplied,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Failure,
      metadata: { reason: 'not_a_party_to_thread' },
    })
    return { ok: false, error: 'Forbidden' }
  }

  // Recipient (initiator) reply → RESPONDED. Creator (ICE) reply keeps it OPEN
  // (awaiting the initiator) but is recorded as a follow-up.
  const newStatus = isRecipient ? 'RESPONDED' : 'OPEN'

  try {
    await prisma.$transaction([
      prisma.vendorQueryMessage.create({
        data: { queryId, authorId: session.user.id, body, messageType: 'REPLY' },
      }),
      prisma.vendorQuery.update({
        where: { id: queryId },
        data: { status: newStatus },
      }),
    ])

    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryReplied,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Success,
      metadata: { newStatus, byRole: isCreator ? 'creator' : 'recipient' },
    })

    revalidatePath(`/vendors/${query.vendorId}`, 'page')
    revalidatePath('/dashboard', 'page')

    return { ok: true, newStatus }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to reply'
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryReplied,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Failure,
      metadata: { error: msg },
    })
    return { ok: false, error: msg }
  }
}

export async function closeQuery(input: CloseQueryInput): Promise<Result<unknown>> {
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Unauthorised' }

  const allowed = await hasPermission(session.user.id, PERMISSIONS.QUERIES_CLOSE)
  if (!allowed) {
    return { ok: false, error: 'You do not have permission to close queries' }
  }

  const parsed = closeQuerySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }
  const { queryId } = parsed.data

  const query = await prisma.vendorQuery.findUnique({ where: { id: queryId } })
  if (!query) return { ok: false, error: 'Query not found' }
  if (query.status === 'CLOSED') return { ok: false, error: 'Query already closed' }

  if (query.createdBy !== session.user.id) {
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryClosed,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Failure,
      metadata: { reason: 'not_creator' },
    })
    return { ok: false, error: 'Forbidden' }
  }

  try {
    await prisma.vendorQuery.update({
      where: { id: queryId },
      data: { status: 'CLOSED', closedBy: session.user.id, closedAt: new Date() },
    })

    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryClosed,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Success,
      metadata: { vendorId: query.vendorId },
    })

    revalidatePath(`/vendors/${query.vendorId}`, 'page')
    revalidatePath('/dashboard', 'page')

    return { ok: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to close query'
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryClosed,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Failure,
      metadata: { error: msg },
    })
    return { ok: false, error: msg }
  }
}

export async function reopenQuery(input: ReopenQueryInput): Promise<Result<unknown>> {
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Unauthorised' }

  const allowed = await hasPermission(session.user.id, PERMISSIONS.QUERIES_REOPEN)
  if (!allowed) {
    return { ok: false, error: 'You do not have permission to reopen queries' }
  }

  const parsed = reopenQuerySchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }
  const { queryId, body } = parsed.data

  const query = await prisma.vendorQuery.findUnique({ where: { id: queryId } })
  if (!query) return { ok: false, error: 'Query not found' }
  if (query.status !== 'RESPONDED') {
    return { ok: false, error: 'Only responded queries can be reopened for more info' }
  }
  if (query.createdBy !== session.user.id) {
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryReopened,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Failure,
      metadata: { reason: 'not_creator' },
    })
    return { ok: false, error: 'Forbidden' }
  }

  try {
    await prisma.$transaction([
      prisma.vendorQueryMessage.create({
        data: { queryId, authorId: session.user.id, body, messageType: 'REOPEN' },
      }),
      prisma.vendorQuery.update({
        where: { id: queryId },
        data: { status: 'OPEN' },
      }),
    ])

    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryReopened,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Success,
      metadata: { vendorId: query.vendorId },
    })

    revalidatePath(`/vendors/${query.vendorId}`, 'page')
    revalidatePath('/dashboard', 'page')

    return { ok: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to reopen query'
    await logAudit({
      userId: session.user.id,
      action: AuditAction.QueryReopened,
      entityType: AuditEntity.VendorQuery,
      entityId: queryId,
      status: AuditStatus.Failure,
      metadata: { error: msg },
    })
    return { ok: false, error: msg }
  }
}

// Server-component readers — exported as async server actions so they can be invoked
// from server components. They check QUERIES_READ before returning.

export async function getVendorQueries(vendorId: string) {
  const session = await auth()
  if (!session?.user?.id) return []

  const allowed = await hasPermission(session.user.id, PERMISSIONS.QUERIES_READ)
  if (!allowed) return []

  return prisma.vendorQuery.findMany({
    where: { vendorId },
    include: {
      creator: { select: { id: true, name: true, email: true } },
      raisedTo: { select: { id: true, name: true, email: true } },
      closer: { select: { id: true, name: true, email: true } },
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { author: { select: { id: true, name: true, email: true } } },
      },
    },
    orderBy: { updatedAt: 'desc' },
  })
}

export async function getOpenQueriesForUser(userId: string) {
  return prisma.vendorQuery.findMany({
    where: {
      OR: [
        { raisedToId: userId, status: 'OPEN' },
        { createdBy: userId, status: 'RESPONDED' },
      ],
    },
    include: {
      vendor: { select: { id: true, businessName: true } },
      creator: { select: { id: true, name: true } },
      raisedTo: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  })
}

export async function getOpenQueryCountForUser(userId: string): Promise<number> {
  return prisma.vendorQuery.count({
    where: {
      OR: [
        { raisedToId: userId, status: 'OPEN' },
        { createdBy: userId, status: 'RESPONDED' },
      ],
    },
  })
}

export type VendorQueriesData = Awaited<ReturnType<typeof getVendorQueries>>
export type OpenQueriesData = Awaited<ReturnType<typeof getOpenQueriesForUser>>
