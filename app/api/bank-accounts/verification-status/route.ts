import { NextRequest, NextResponse } from 'next/server'
import { fetchValidation, deriveStatus } from '@/lib/integrations/razorpay/razorpay-verification'
import { auth } from '@/lib/auth/auth'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }

  const favId = request.nextUrl.searchParams.get('favId')
  if (!favId || !/^fav_[A-Za-z0-9_]+$/.test(favId)) {
    return NextResponse.json({ error: 'Invalid favId' }, { status: 400 })
  }

  try {
    const result = await fetchValidation(favId)
    const status = deriveStatus(result)

    if (status === 'VERIFIED') {
      await logAudit({
        userId: session.user.id,
        action: AuditAction.VerificationStatus,
        entityType: AuditEntity.VendorBankAccount,
        entityId: favId,
        status: AuditStatus.Success,
        metadata: { status, nameMatchScore: result.nameMatchScore },
      })
    }

    return NextResponse.json({
      favId,
      status,
      registeredName: result.registeredName,
      nameMatchScore: result.nameMatchScore,
      failureReason: result.failureReason,
    })
  } catch (error: any) {
    console.error('Verification status fetch error:', error)
    await logAudit({
      userId: session.user.id,
      action: AuditAction.VerificationStatus,
      entityType: AuditEntity.VendorBankAccount,
      entityId: favId,
      status: AuditStatus.Failure,
      metadata: { error: error?.message || 'Failed to fetch verification status' },
    })
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch verification status' },
      { status: 502 },
    )
  }
}
