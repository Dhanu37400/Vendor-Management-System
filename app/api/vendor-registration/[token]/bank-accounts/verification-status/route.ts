import { NextRequest, NextResponse } from 'next/server'
import { fetchValidation, deriveStatus } from '@/lib/integrations/razorpay/razorpay-verification'
import { validateInvitationToken } from '@/lib/vendor/vendor-invitation'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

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

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  let vendorId: string | null = null
  let invitationId: string | null = null
  let favId: string | null = null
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

    if (!checkRateLimit(ipRateLimit, ip, 60)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 },
      )
    }
    if (!checkRateLimit(tokenRateLimit, token, 120)) {
      return NextResponse.json(
        { error: 'Too many status checks for this invitation.' },
        { status: 429 },
      )
    }

    favId = request.nextUrl.searchParams.get('favId')
    if (!favId || !/^fav_[A-Za-z0-9_]+$/.test(favId)) {
      return NextResponse.json({ error: 'Invalid favId' }, { status: 400 })
    }

    const result = await fetchValidation(favId)
    const status = deriveStatus(result)

    if (status === 'VERIFIED') {
      await logAudit({
        userId: null,
        action: AuditAction.VerificationStatus,
        entityType: AuditEntity.VendorBankAccount,
        entityId: favId,
        status: AuditStatus.Success,
        metadata: {
          selfRegistration: true,
          vendorId,
          invitationId,
          status,
          nameMatchScore: result.nameMatchScore,
        },
      })
    }

    return NextResponse.json({
      favId,
      status,
      registeredName: result.registeredName,
      nameMatchScore: result.nameMatchScore,
      failureReason: result.failureReason,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch verification status'
    console.error('Vendor self-registration verification status error:', err)
    await logAudit({
      userId: null,
      action: AuditAction.VerificationStatus,
      entityType: AuditEntity.VendorBankAccount,
      entityId: favId ?? undefined,
      status: AuditStatus.Failure,
      metadata: { selfRegistration: true, vendorId, invitationId, error: message },
    })
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
