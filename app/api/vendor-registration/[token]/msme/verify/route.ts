import { NextRequest, NextResponse } from 'next/server'
import { verifyMsmeNumber, MSMEAPIError } from '@/lib/integrations/msme/msme-api'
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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  let vendorId: string | null = null
  let invitationId: string | null = null
  let idNumber: string | null = null
  try {
    const { token } = await context.params

    const tokenValidation = await validateInvitationToken(token)
    if (!tokenValidation.valid) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: tokenValidation.reason || 'Invalid invitation' } },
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
        { success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests. Please try again later.' } },
        { status: 429 },
      )
    }
    if (!checkRateLimit(tokenRateLimit, token, 20)) {
      return NextResponse.json(
        { success: false, error: { code: 'RATE_LIMIT', message: 'Too many verification attempts for this invitation.' } },
        { status: 429 },
      )
    }

    const body = await request.json().catch(() => null)
    const idNumberRaw = body && typeof body === 'object' ? (body as Record<string, unknown>).idNumber : undefined

    if (!idNumberRaw || typeof idNumberRaw !== 'string') {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_REQUEST', message: 'idNumber is required' } },
        { status: 400 },
      )
    }

    idNumber = idNumberRaw.toUpperCase().trim()
    const details = await verifyMsmeNumber(idNumber)

    await logAudit({
      userId: null,
      action: AuditAction.Verify,
      entityType: AuditEntity.MsmeVerify,
      entityId: idNumber,
      status: AuditStatus.Success,
      newValues: {
        idNumber,
        enterpriseName: details.enterpriseName,
        msmeType: details.msmeType,
      },
      metadata: { selfRegistration: true, vendorId, invitationId },
    })

    return NextResponse.json({ success: true, data: details })
  } catch (error) {
    await logAudit({
      userId: null,
      action: AuditAction.Verify,
      entityType: AuditEntity.MsmeVerify,
      entityId: idNumber ?? undefined,
      status: AuditStatus.Failure,
      metadata: {
        selfRegistration: true,
        vendorId,
        invitationId,
        code: error instanceof MSMEAPIError ? error.code : 'API_ERROR',
        error: error instanceof Error ? error.message : 'Failed to verify MSME number',
      },
    })

    if (error instanceof MSMEAPIError) {
      const status =
        error.code === 'NOT_FOUND' ? 404 :
        error.code === 'INVALID_FORMAT' ? 400 :
        error.code === 'AUTH_FAILED' ? 502 :
        error.code === 'TIMEOUT' ? 504 :
        500

      return NextResponse.json(
        { success: false, error: { code: error.code, message: error.message } },
        { status },
      )
    }

    console.error('Vendor self-registration MSME verify error:', error)
    return NextResponse.json(
      { success: false, error: { code: 'API_ERROR', message: 'Failed to verify MSME number' } },
      { status: 500 },
    )
  }
}
