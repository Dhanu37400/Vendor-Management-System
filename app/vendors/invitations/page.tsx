import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { vendorInvitationService } from '@/lib/services/vendor-invitation.service'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { H2, Body } from '@/components/ui/typography'
import { VENDOR_INVITATION_STATUS, type VendorInvitationStatus } from '@/lib/vendor/vendor-invitation-status'
import { StatusFilter } from './_components/status-filter'

const PAGE_SIZE = 10

function isVendorInvitationStatus(value: string | undefined): value is VendorInvitationStatus {
  return value === VENDOR_INVITATION_STATUS.PENDING || value === VENDOR_INVITATION_STATUS.COMPLETED
}

export default async function VendorInvitationsPage({
  searchParams
}: {
  searchParams: Promise<{ success?: string; error?: string; page?: string; status?: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_CREATE)

  const search = await searchParams
  const page = parseInt(search.page || '1')
  const status = isVendorInvitationStatus(search.status) ? search.status : undefined

  const { invitations, totalPages } = await vendorInvitationService.listForAdmin({
    page,
    pageSize: PAGE_SIZE,
    status,
  })

  const buildHref = (params: { page?: number }) => {
    const query = new URLSearchParams()
    if (status) query.set('status', status)
    if (params.page && params.page > 1) query.set('page', String(params.page))
    const qs = query.toString()
    return qs ? `?${qs}` : '?'
  }

  const getErrorMessage = (error: string) => {
    switch (error) {
      default: return 'An error occurred'
    }
  }

  const getSuccessMessage = (success: string) => {
    switch (success) {
      case 'invited': return 'Vendor invitation sent. Vendor created in Draft status.'
      default: return 'Invitation sent successfully!'
    }
  }

  return (
    <>
    <header className="flex h-12 shrink-0 items-center gap-2 border-b">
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
                <BreadcrumbPage>Vendor Invitations</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
    <div className="flex flex-1 flex-col gap-4 p-4">
      <div>
                <H2>Vendor Invitations</H2>
                <Body className="text-kotak-grey1">Track invitations sent to vendors and their registration status</Body>
              </div>

      {search.success && (
        <div className="p-3 bg-green-50 text-green-700 rounded-md text-sm">
          {getSuccessMessage(search.success)}
        </div>
      )}
      {search.error && (
        <div className="p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          {getErrorMessage(search.error)}
        </div>
      )}

      <div className="flex items-center">
        <StatusFilter value={status} />
      </div>

      <Card>
        <CardContent>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invitations sent yet</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Business Name</TableHead>
                    <TableHead>GST Number</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((invitation) => (
                    <TableRow key={invitation.id}>
                      <TableCell className="font-medium">{invitation.email}</TableCell>
                      <TableCell>{invitation.gstLegalName || '-'}</TableCell>
                      <TableCell>{invitation.gstNumber || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={invitation.status === VENDOR_INVITATION_STATUS.PENDING ? 'default' : invitation.status === VENDOR_INVITATION_STATUS.COMPLETED ? 'secondary' : 'outline'}>
                          {invitation.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(invitation.expiresAt).toLocaleDateString()}</TableCell>
                      <TableCell>{new Date(invitation.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {totalPages > 1 && (
                <div className="mt-4">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          href={page > 1 ? buildHref({ page: page - 1 }) : '#'}
                          className={page <= 1 ? 'pointer-events-none opacity-50' : ''}
                        />
                      </PaginationItem>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <PaginationItem key={p}>
                          <PaginationLink href={buildHref({ page: p })} isActive={p === page}>
                            {p}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      <PaginationItem>
                        <PaginationNext
                          href={page < totalPages ? buildHref({ page: page + 1 }) : '#'}
                          className={page >= totalPages ? 'pointer-events-none opacity-50' : ''}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
    </>
  )
}
