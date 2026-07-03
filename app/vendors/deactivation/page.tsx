import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { H2, Body } from '@/components/ui/typography'
import { BulkDeactivateForm } from './_components/bulk-deactivate-form'

export default async function VendorDeactivationPage() {
  await requirePermission(PERMISSIONS.VENDORS_DEACTIVATE)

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
                <BreadcrumbPage>Deactivate Vendors</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <H2>Deactivate Vendors</H2>
          <Body className="text-kotak-grey1">
            Upload an Oracle export to deactivate vendors in bulk. Each row is matched to a
            vendor by PAN and Vendor Code and set to Inactive.
          </Body>
        </div>

        <BulkDeactivateForm />
      </div>
    </>
  )
}
