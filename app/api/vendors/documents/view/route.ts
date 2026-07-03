import { NextRequest, NextResponse } from 'next/server'
import { BlobServiceClient } from '@azure/storage-blob'
import { auth } from '@/lib/auth/auth'
import { hasAnyPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING!
const ALLOWED_CONTAINERS = new Set([
  process.env.AZURE_VENDOR_DOCUMENTS_CONTAINER || 'vendor-documents',
])

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const allowed = await hasAnyPermission(session.user.id, [
    PERMISSIONS.VENDORS_APPROVE,
    PERMISSIONS.VENDORS_CREATE,
    PERMISSIONS.VENDORS_READ,
  ])
  if (!allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const rawUrl = request.nextUrl.searchParams.get('url')
  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing url' }, { status: 400 })
  }

  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return NextResponse.json({ error: 'Invalid url' }, { status: 400 })
  }

  // pathname looks like: /{container}/{blobName...}
  const segments = parsed.pathname.replace(/^\/+/, '').split('/')
  const container = segments.shift()
  const blobName = segments.join('/')
  if (!container || !blobName || !ALLOWED_CONTAINERS.has(container)) {
    return NextResponse.json({ error: 'Container not allowed' }, { status: 403 })
  }

  try {
    const svc = BlobServiceClient.fromConnectionString(connectionString)
    const blob = svc.getContainerClient(container).getBlobClient(blobName)

    const props = await blob.getProperties()
    const buffer = await blob.downloadToBuffer()

    void logAudit({
      userId: session.user.id,
      action: AuditAction.View,
      entityType: AuditEntity.VendorDocument,
      status: AuditStatus.Success,
      metadata: { container, blobName, contentType: props.contentType },
    })

    const fileName = blobName.split('/').pop() ?? 'document'
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': props.contentType ?? 'application/octet-stream',
        'Content-Length': String(buffer.length),
        'Content-Disposition': `inline; filename="${fileName.replace(/"/g, '')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch document'
    console.error('[documents/view] fetch failed:', err)
    return NextResponse.json({ error: msg }, { status: 502 })
  }
}
