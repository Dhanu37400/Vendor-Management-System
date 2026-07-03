import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'
import { vendorService } from '@/lib/services/vendor.service'
import { requirePermission } from '@/lib/auth/rbac'
import { auth } from '@/lib/auth/auth'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import Link from 'next/link'
import { Eye } from 'lucide-react'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { H2, Body } from '@/components/ui/typography'

const ITEMS_PER_PAGE = 10

export default async function VendorReviewListPage({
  searchParams
}: {
  searchParams: Promise<{ page?: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_CREATE)

  const session = await auth()
  const initiatorId = session!.user.id

  const { page: pageParam } = await searchParams
  const currentPage = Number(pageParam) || 1

  const { vendors: draftVendors, totalPages } =
    await vendorService.listByStatusWithLatestCompletedInvitation({
      status: VENDOR_STATUS.PENDING_REVIEW,
      initiatorId,
      page: currentPage,
      pageSize: ITEMS_PER_PAGE,
    })

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-kotak-grey2">
        <div className="flex items-center gap-2 px-3">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Vendors Review</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">
     
      <div>
        <H2>Vendor Registrations Pending Review</H2>
        <Body className="text-kotak-grey1">Review vendor registrations before submitting for approval workflow</Body>
      </div>

      <div className="rounded-lg border border-kotak-grey2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Business Name</TableHead>
              <TableHead>GST Number</TableHead>
              <TableHead>PAN Number</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {draftVendors.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  No vendors pending review
                </TableCell>
              </TableRow>
            ) : (
              draftVendors.map((vendor) => {
                const invitation = vendor.invitations[0]
                return (
                  <TableRow key={vendor.id}>
                    <TableCell className="font-medium">{vendor.businessName}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm">{vendor.gstNumber || 'N/A'}</span>
                        {vendor.gstVerified && (
                          <Badge className="bg-green-100 text-green-800 text-xs">Verified</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{vendor.panNumber}</TableCell>
                    <TableCell className="text-sm">
                      {invitation?.submittedAt ? new Date(invitation.submittedAt).toLocaleDateString() : 'N/A'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">
                        Pending Review
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/vendors/review/${vendor.id}/wizard`}>
                        <Button size="sm">
                          <Eye className="mr-2 h-4 w-4" />
                          Review
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious 
                href={currentPage > 1 ? `?page=${currentPage - 1}` : '#'}
                className={currentPage === 1 ? 'pointer-events-none opacity-50' : ''}
              />
            </PaginationItem>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <PaginationItem key={page}>
                <PaginationLink href={`?page=${page}`} isActive={page === currentPage}>
                  {page}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext 
                href={currentPage < totalPages ? `?page=${currentPage + 1}` : '#'}
                className={currentPage === totalPages ? 'pointer-events-none opacity-50' : ''}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
    </>
  )
}
