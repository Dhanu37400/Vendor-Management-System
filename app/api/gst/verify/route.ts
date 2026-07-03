import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { verifyGSTNumber } from '@/lib/integrations/gst/gst-verification'
import { prisma } from '@/lib/db'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { z } from 'zod'

const requestSchema = z.object({
  gstin: z.string().length(15, 'GST number must be exactly 15 characters'),
  vendorId: z.string().min(1).optional(),
  skipDuplicateCheck: z.boolean().optional(),
})

const rateLimitMap = new Map<string, { count: number; resetTime: number }>()

function checkRateLimit(key: string): boolean {
  const now = Date.now()
  const limit = rateLimitMap.get(key)

  if (!limit || now > limit.resetTime) {
    rateLimitMap.set(key, { count: 1, resetTime: now + 60000 })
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

    if (!checkRateLimit(session.user.id)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const validated = requestSchema.safeParse(body)

    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.flatten().fieldErrors.gstin?.[0] || 'Invalid GST format' },
        { status: 400 }
      )
    }

    if (!validated.data.skipDuplicateCheck) {
      const existingVendor = await prisma.vendor.findFirst({
        where: {
          gstNumber: validated.data.gstin,
          ...(validated.data.vendorId
            ? { NOT: { id: validated.data.vendorId } }
            : {}),
        },
      })

      if (existingVendor) {
        return NextResponse.json(
          { error: 'This GST number is already registered in the system' },
          { status: 409 }
        )
      }
    }

    const gstDetails = await verifyGSTNumber(validated.data.gstin)

    await logAudit({
      userId: actorId,
      action: AuditAction.Verify,
      entityType: AuditEntity.GstVerify,
      entityId: validated.data.gstin,
      status: AuditStatus.Success,
      metadata: { gstin: validated.data.gstin || null },
    })

    return NextResponse.json(gstDetails)
  } catch (error: any) {
    console.error('GST verification error:', error)
    await logAudit({
      userId: actorId,
      action: AuditAction.Verify,
      entityType: AuditEntity.GstVerify,
      status: AuditStatus.Failure,
      metadata: { error: error?.message || 'Failed to verify GST number' },
    })
    return NextResponse.json(
      { error: error.message || 'Failed to verify GST number' },
      { status: 500 }
    )
  }
}
