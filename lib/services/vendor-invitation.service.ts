import 'server-only'
import { vendorInvitationRepository } from '@/lib/repositories/vendor-invitation.repository'
import { type VendorInvitationStatus } from '@/lib/vendor/vendor-invitation-status'

export type ListInvitationsQuery = {
  page: number
  pageSize: number
  status?: VendorInvitationStatus
}

export const vendorInvitationService = {
  async listForAdmin(query: ListInvitationsQuery) {
    const skip = (query.page - 1) * query.pageSize

    const [invitations, total] = await Promise.all([
      vendorInvitationRepository.findManyWithVendor({ skip, take: query.pageSize, status: query.status }),
      vendorInvitationRepository.count({ status: query.status }),
    ])

    return {
      invitations,
      total,
      totalPages: Math.ceil(total / query.pageSize),
      currentPage: query.page,
      pageSize: query.pageSize,
    }
  },
}
