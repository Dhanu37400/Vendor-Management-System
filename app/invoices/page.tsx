import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Button } from '@/components/ui/button'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { InvoiceListClient } from './_components/invoice-list-client'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

export default async function InvoicesPage() {
  try {
    await requirePermission(PERMISSIONS.INVOICES_READ)
  } catch (error) {
    redirect('/unauthorized')
  }

  const session = await auth()
  const isVendor = session?.user?.role === 'VENDOR'

  const [rawInvoices, vendors] = await Promise.all([
    prisma.invoice.findMany({
      include: { 
        vendor: { select: { id: true, businessName: true } },
        submitter: { select: { name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.vendor.findMany({
      where: { status: VENDOR_STATUS.ACTIVE },
      select: { id: true, businessName: true },
      orderBy: { businessName: 'asc' }
    })
  ])

  const invoices = rawInvoices.map(invoice => ({
    ...invoice,
    invoiceAmount: invoice.invoiceAmount.toString(),
    sgstAmount: invoice.sgstAmount?.toString() || null,
    cgstAmount: invoice.cgstAmount?.toString() || null,
    igstAmount: invoice.igstAmount?.toString() || null,
    totalAmount: invoice.totalAmount.toString(),
  }))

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
                <BreadcrumbPage>Invoices</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">Invoice Management</h2>
            <p className="text-muted-foreground">View and manage all invoices</p>
          </div>
          <Link href="/invoices/submit">
            <Button>Submit Invoice</Button>
          </Link>
        </div>

        <InvoiceListClient invoices={invoices} vendors={vendors} isVendor={isVendor} />
      </div>
    </>
  )
}
