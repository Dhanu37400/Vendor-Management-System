import { panEntityService } from '@/lib/services/pan-entity.service'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { H2, Body } from '@/components/ui/typography'
import { PanEntityListClient } from './_components/pan-entity-list-client'

const ITEMS_PER_PAGE = 10

export default async function PanEntitiesPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_READ)

  const { q, page } = await searchParams
  const searchTerm = q?.trim() ?? ''
  const currentPage = Math.max(1, Number(page) || 1)

  const { panEntities, total: totalCount, totalPages } = await panEntityService.listForAdmin({
    searchTerm,
    page: currentPage,
    pageSize: ITEMS_PER_PAGE,
  })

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
                <BreadcrumbLink href="/pan-entities">Admin</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>PAN Entities</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">

        <div>
          <H2>PAN Entities</H2>
          <Body className="text-kotak-grey1">View all PAN holders and their associated vendors</Body>
        </div>

        <PanEntityListClient
          panEntities={panEntities}
          searchTerm={searchTerm}
          currentPage={currentPage}
          totalPages={totalPages}
          total={totalCount}
          pageSize={ITEMS_PER_PAGE}
        />
      </div>
    </>
  )
}
