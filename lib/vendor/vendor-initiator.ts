import { prisma } from '@/lib/db'

// The initiator is denormalised onto Vendor.initiatorId at creation time
// (admin invitation or wizard) and backfilled from VendorInvitation /
// ApprovalWorkflow / first Admin user for legacy rows. One column read.
export async function resolveVendorInitiator(vendorId: string): Promise<string | null> {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { initiatorId: true },
  })
  return vendor?.initiatorId ?? null
}
