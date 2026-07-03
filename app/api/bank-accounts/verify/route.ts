import { NextRequest, NextResponse } from 'next/server'
import { createBankAccountValidation, deriveStatus } from '@/lib/integrations/razorpay/razorpay-verification'
import { mockBuildWebhookPayload } from '@/lib/integrations/razorpay/razorpay-verification-mock'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { z } from 'zod'

const USE_MOCK = process.env.NODE_ENV === 'development' || process.env.USE_MOCK_RAZORPAY_API === 'true'

const requestSchema = z.object({
  accountNumber: z.string().min(9).max(18),
  ifscCode: z.string().length(11),
  accountHolderName: z.string().min(1),
  vendorEmail: z.string().email().optional(),
  vendorPhone: z.string().optional(),
  vendorId: z.string().optional(),
})

const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const limit = rateLimitMap.get(ip)

  if (!limit || now > limit.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + 60000 })
    return true
  }

  if (limit.count >= 10) {
    return false
  }

  limit.count++
  return true
}

export async function POST(request: NextRequest) {
  let actorId: string | null = null
  try {
    const session = await auth()

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }
    actorId = session.user.id

    const canCreate = await hasPermission(session.user.id, PERMISSIONS.VENDORS_CREATE)
    if (!canCreate) {
      return NextResponse.json(
        { error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const validated = requestSchema.safeParse(body)

    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.flatten().fieldErrors },
        { status: 400 }
      )
    }

    const data = validated.data

    const created = await createBankAccountValidation({
      bankAccountId: `verify_${session.user.id}_${Date.now()}`,
      accountNumber: data.accountNumber,
      ifsc: data.ifscCode,
      accountHolderName: data.accountHolderName,
      vendorEmail: data.vendorEmail || 'no-email@vendor.invalid',
      vendorPhone: data.vendorPhone || '0000000000',
      vendorId: data.vendorId || 'unsaved',
    })

    await logAudit({
      userId: actorId,
      action: AuditAction.Verify,
      entityType: AuditEntity.VendorBankAccount,
      entityId: created.favId,
      status: AuditStatus.Success,
      metadata: {
        vendorId: data.vendorId || null,
        favId: created.favId,
        faId: created.faId,
        ifsc: data.ifscCode,
        accountLast4: data.accountNumber.slice(-4),
      },
    })

    if (USE_MOCK) {
      const result = mockBuildWebhookPayload(created.favId, data.accountNumber)
      return NextResponse.json({
        favId: created.favId,
        faId: created.faId,
        contactId: created.contactId,
        status: deriveStatus(result),
        registeredName: result.registeredName,
        nameMatchScore: result.nameMatchScore,
      })
    }

    return NextResponse.json({
      favId: created.favId,
      faId: created.faId,
      contactId: created.contactId,
      status: 'PENDING',
    })
  } catch (error: any) {
    console.error('Bank verification error:', error)
    await logAudit({
      userId: actorId,
      action: AuditAction.Verify,
      entityType: AuditEntity.VendorBankAccount,
      status: AuditStatus.Failure,
      metadata: { error: error?.message || 'Failed to verify bank account' },
    })
    return NextResponse.json(
      { error: error.message || 'Failed to verify bank account' },
      { status: 500 }
    )
  }
}
