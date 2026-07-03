import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { verifyMsmeNumber, MSMEAPIError } from '@/lib/integrations/msme/msme-api'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

export async function POST(request: NextRequest) {
  let actorId: string | null = null
  let idNumber: string | null = null
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        { status: 401 },
      )
    }
    actorId = session.user.id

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

    try {
      await logAudit({
        userId: session.user.id,
        action: AuditAction.Verify,
        entityType: AuditEntity.MsmeVerify,
        entityId: idNumber,
        status: AuditStatus.Success,
        newValues: {
          idNumber,
          enterpriseName: details.enterpriseName,
          msmeType: details.msmeType,
        },
      })
    } catch (auditErr) {
      console.error('MSME verify audit log failed', auditErr)
    }

    return NextResponse.json({ success: true, data: details })
  } catch (error) {
    try {
      await logAudit({
        userId: actorId,
        action: AuditAction.Verify,
        entityType: AuditEntity.MsmeVerify,
        entityId: idNumber ?? undefined,
        status: AuditStatus.Failure,
        metadata: {
          code: error instanceof MSMEAPIError ? error.code : 'API_ERROR',
          error: error instanceof Error ? error.message : 'Failed to verify MSME number',
        },
      })
    } catch (auditErr) {
      console.error('MSME verify audit log failed', auditErr)
    }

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

    console.error('MSME verify error:', error)
    return NextResponse.json(
      { success: false, error: { code: 'API_ERROR', message: 'Failed to verify MSME number' } },
      { status: 500 },
    )
  }
}
