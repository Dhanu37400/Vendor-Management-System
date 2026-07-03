import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { uploadVendorDocument } from '@/lib/integrations/azure/azure-storage'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
])

export async function POST(request: NextRequest) {
  let actorId: string | null = null
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    actorId = session.user.id

    const allowed = await hasPermission(session.user.id, PERMISSIONS.VENDORS_CREATE)
    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File exceeds 10 MB' }, { status: 400 })
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: 'Only PDF, JPG, JPEG, PNG are allowed' },
        { status: 400 },
      )
    }

    const gstNumber = (formData.get('gstNumber') as string | null)?.trim() || null
    const panNumber = (formData.get('panNumber') as string | null)?.trim() || null
    const folder = gstNumber || panNumber || undefined

    const buffer = Buffer.from(await file.arrayBuffer())
    const documentUrl = await uploadVendorDocument(buffer, file.name, file.type, folder)

    await logAudit({
      userId: actorId,
      action: AuditAction.Create,
      entityType: AuditEntity.VendorDocument,
      status: AuditStatus.Success,
      metadata: {
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        documentUrl,
      },
    })

    return NextResponse.json({
      documentUrl,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Upload failed'
    console.error('Vendor document upload error:', err)
    await logAudit({
      userId: actorId,
      action: AuditAction.Create,
      entityType: AuditEntity.VendorDocument,
      status: AuditStatus.Failure,
      metadata: { error: message },
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
