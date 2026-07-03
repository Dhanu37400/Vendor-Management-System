import { NextRequest, NextResponse } from 'next/server'
import { uploadVendorDocument } from '@/lib/integrations/azure/azure-storage'
import { validateInvitationToken } from '@/lib/vendor/vendor-invitation'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
])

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
    if (!checkRateLimit(tokenRateLimit, token, 30)) {
      return NextResponse.json(
        { error: 'Too many uploads for this invitation.' },
        { status: 429 },
      )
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
      userId: null,
      action: AuditAction.Create,
      entityType: AuditEntity.VendorDocument,
      status: AuditStatus.Success,
      metadata: {
        selfRegistration: true,
        vendorId,
        invitationId,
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
    console.error('Vendor self-registration document upload error:', err)
    await logAudit({
      userId: null,
      action: AuditAction.Create,
      entityType: AuditEntity.VendorDocument,
      status: AuditStatus.Failure,
      metadata: { selfRegistration: true, vendorId, invitationId, error: message },
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
