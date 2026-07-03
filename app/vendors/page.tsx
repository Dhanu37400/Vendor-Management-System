import { auth } from '@/lib/auth/auth'
import { hasPermissionFromSession, requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { redirect } from 'next/navigation'
import { vendorService } from '@/lib/services/vendor.service'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { VendorListClient } from './_components/vendor-list-client'
import { H2, Body } from '@/components/ui/typography'

const ITEMS_PER_PAGE = 10

export default async function VendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>
}) {
  try {
    await requirePermission(PERMISSIONS.VENDORS_READ)
  } catch (error) {
    redirect('/unauthorized')
  }

  const session = await auth()
  const canActivate = hasPermissionFromSession(session, PERMISSIONS.VENDORS_APPROVE)
  const canUpdate = hasPermissionFromSession(session, PERMISSIONS.VENDORS_UPDATE)

  const { q, status, page } = await searchParams
  const searchTerm = q?.trim() ?? ''
  const statusFilter = status?.trim() ?? ''
  const currentPage = Math.max(1, Number(page) || 1)

  const { vendors, total, totalPages } = await vendorService.listForAdmin({
    searchTerm,
    status: statusFilter || undefined,
    page: currentPage,
    pageSize: ITEMS_PER_PAGE,
  })

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-kotak-grey2">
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
                <BreadcrumbPage>Vendors</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <H2>Vendor Management</H2>
          <Body className="text-kotak-black/60">View and manage all registered vendors</Body>
        </div>

        <VendorListClient
          vendors={vendors}
          searchTerm={searchTerm}
          statusFilter={statusFilter}
          currentPage={currentPage}
          totalPages={totalPages}
          total={total}
          pageSize={ITEMS_PER_PAGE}
          canActivate={canActivate}
          canUpdate={canUpdate}
        />
      </div>
    </>
  )
}
