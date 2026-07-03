import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db'
import { redirect } from 'next/navigation'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { InvoiceFormWithOCR } from './_components/invoice-form-with-ocr'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

export default async function SubmitInvoicePage() {
  try {
    await requirePermission(PERMISSIONS.INVOICES_CREATE)
  } catch (error) {
    redirect('/unauthorized')
  }
  
  const session = await auth()

  if (!session?.user?.id) {
    redirect('/login')
  }

  // Get vendor for current user if they are a vendor
  const userVendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true, businessName: true }
  })

  // If user is a vendor, only show their vendor
  const vendors = userVendor 
    ? [userVendor]
    : await prisma.vendor.findMany({
        where: { status: VENDOR_STATUS.ACTIVE },
        select: { id: true, businessName: true },
        orderBy: { businessName: 'asc' }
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
                <BreadcrumbLink href="/invoices">Invoices</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Submit Invoice</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <h2 className="text-3xl font-bold">Submit Invoice</h2>
          <p className="text-muted-foreground">Submit a new invoice for approval</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Details</CardTitle>
            <CardDescription>Upload invoice document or fill in manually</CardDescription>
          </CardHeader>
          <CardContent>
            <InvoiceFormWithOCR vendors={vendors} userVendor={userVendor} />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
