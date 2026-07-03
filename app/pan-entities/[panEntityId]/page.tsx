import { notFound } from 'next/navigation'
import { panEntityService } from '@/lib/services/pan-entity.service'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Eye } from 'lucide-react'
import Link from 'next/link'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

const ITEMS_PER_PAGE = 10

export default async function PanEntityDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ panEntityId: string }>
  searchParams: Promise<{ page?: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_READ)
  
  const { panEntityId } = await params
  const { page } = await searchParams
  const currentPage = Number(page) || 1

  const result = await panEntityService.getDetailWithVendors({
    panEntityId,
    page: currentPage,
    pageSize: ITEMS_PER_PAGE,
  })

  if (!result) notFound()

  const { panEntity, totalVendors, totalPages } = result
  
  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b">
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
                <BreadcrumbLink href="/pan-entities">PAN Entities</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{panEntity.panHolderName}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <h2 className="text-3xl font-bold">{panEntity.panHolderName}</h2>
          <p className="text-muted-foreground">
            PAN: {panEntity.panNumber} • Type: {panEntity.entityType || 'N/A'}
          </p>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle>Associated Vendors ({totalVendors})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Business Name</TableHead>
                    <TableHead>GST Number</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Invoices</TableHead>
                    <TableHead className="text-right">Contacts</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {panEntity.vendors.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No vendors under this PAN
                      </TableCell>
                    </TableRow>
                  ) : (
                    panEntity.vendors.map((vendor) => (
                      <TableRow key={vendor.id}>
                        <TableCell className="font-medium">{vendor.businessName}</TableCell>
                        <TableCell className="font-mono">{vendor.gstNumber || 'N/A'}</TableCell>
                        <TableCell>
                          <Badge variant={vendor.status === VENDOR_STATUS.ACTIVE ? 'default' : 'secondary'}>
                            {vendor.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{vendor._count.invoices}</TableCell>
                        <TableCell className="text-right">{vendor._count.contacts}</TableCell>
                        <TableCell className="text-right">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-kotak-blue hover:text-kotak-blue5 hover:bg-kotak-grey3"
                            asChild
                          >
                            <Link href={`/vendors/${vendor.id}`}>
                              <Button variant="outline" size="sm"><Eye className="h-4 w-4" /></Button>
                              <span className="sr-only">View Details</span>
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            
            {totalPages > 1 && (
              <div className="mt-4">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious 
                        href={currentPage > 1 ? `?page=${currentPage - 1}` : '#'}
                      />
                    </PaginationItem>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <PaginationItem key={pageNum}>
                        <PaginationLink 
                          href={`?page=${pageNum}`}
                          isActive={currentPage === pageNum}
                        >
                          {pageNum}
                        </PaginationLink>
                      </PaginationItem>
                    ))}
                    <PaginationItem>
                      <PaginationNext 
                        href={currentPage < totalPages ? `?page=${currentPage + 1}` : '#'}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
