import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createBankAccountValidation, deriveStatus } from '@/lib/integrations/razorpay/razorpay-verification'
import { mockBuildWebhookPayload } from '@/lib/integrations/razorpay/razorpay-verification-mock'
import { prisma } from '@/lib/db'
import { validateInvitationToken } from '@/lib/vendor/vendor-invitation'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

const USE_MOCK =
  process.env.NODE_ENV === 'development' ||
  process.env.USE_MOCK_RAZORPAY_API === 'true'

const requestSchema = z.object({
  accountNumber: z.string().min(9).max(18),
  ifscCode: z.string().length(11),
  accountHolderName: z.string().min(1),
})

const ipRateLimit = new Map<string, { count: number; resetTime: number }>()
const tokenRateLimit = new Map<string, { count: number; resetTime: number }>()

function checkRateLimit(map: Map<string, { count: number; resetTime: number }>, key: string, max: number) {
  const now = Date.now()
  const limit = map.get(key)
  if (!limit || now > limit.resetTime) {
    map.set(key, { count: 1, resetTime: now + 60000 })
    return true
  }
  if (limit.count >= max) return false
  limit.count++
  return true
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  let vendorId: string | null = null
  let invitationId: string | null = null
  try {
    const { token } = await context.params

    const tokenValidation = await validateInvitationToken(token)
    if (!tokenValidation.valid) {
      return NextResponse.json(
        { error: tokenValidation.reason || 'Invalid invitation' },
        { status: 401 },
      )
    }
    vendorId = tokenValidation.invitation?.vendorId ?? null
    invitationId = tokenValidation.invitation?.id ?? null

    const ip =
      request.headers.get('x-forwarded-for') ||
      request.headers.get('x-real-ip') ||
      'unknown'

    if (!checkRateLimit(ipRateLimit, ip, 10)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 },
      )
    }
    if (!checkRateLimit(tokenRateLimit, token, 20)) {
      return NextResponse.json(
        { error: 'Too many verification attempts for this invitation.' },
        { status: 429 },
      )
    }

    const body = await request.json()
    const validated = requestSchema.safeParse(body)
    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.flatten().fieldErrors },
        { status: 400 },
      )
    }
    const data = validated.data
   
    let vendorEmail = 'no-email@vendor.invalid'
    let vendorPhone = '0000000000'
    let vendorIdForRazorpay = 'preview'
   
    const previewId = `preview_${token}_${Date.now()}`

    const created = await createBankAccountValidation({
      bankAccountId: previewId,
      accountNumber: data.accountNumber,
      ifsc: data.ifscCode,
      accountHolderName: data.accountHolderName,
      vendorEmail,
      vendorPhone,
      vendorId: vendorIdForRazorpay,
    })

    await logAudit({
      userId: null,
      action: AuditAction.Verify,
      entityType: AuditEntity.VendorBankAccount,
      entityId: created.favId,
      status: AuditStatus.Success,
      metadata: {
        selfRegistration: true,
        vendorId,
        invitationId,
        favId: created.favId,
        faId: created.faId,
        ifsc: data.ifscCode,
        accountLast4: data.accountNumber.slice(-4),
        preview: true,
      },
    })

    if (USE_MOCK) {
      const result = mockBuildWebhookPayload(created.favId, data.accountNumber)
      const newStatus = deriveStatus(result)
      return NextResponse.json({
        favId: created.favId,
        faId: created.faId,
        contactId: created.contactId,
        status: newStatus,
        registeredName: result.registeredName,
        nameMatchScore: result.nameMatchScore,
        preview: true,
      })
    }

    return NextResponse.json({
      favId: created.favId,
      faId: created.faId,
      contactId: created.contactId,
      status: 'PENDING',
      preview: true,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to verify bank account'
    console.error('Vendor self-registration bank verification error:', err)
    await logAudit({
      userId: null,
      action: AuditAction.Verify,
      entityType: AuditEntity.VendorBankAccount,
      status: AuditStatus.Failure,
      metadata: { selfRegistration: true, vendorId, invitationId, error: message },
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
