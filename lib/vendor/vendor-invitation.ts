import { prisma } from '@/lib/db'
import { VENDOR_INVITATION_STATUS } from '@/lib/vendor/vendor-invitation-status'

export async function validateInvitationToken(token: string) {
  const invitation = await prisma.vendorInvitation.findUnique({
    where: { token },
    include: { vendor: true }
  })

  if (!invitation) return { valid: false, reason: 'Invalid token' }
  if (invitation.status === VENDOR_INVITATION_STATUS.COMPLETED) return { valid: false, reason: 'Form already submitted' }
  if (invitation.expiresAt < new Date()) return { valid: false, reason: 'Token expired' }

  return { valid: true, invitation }
}
