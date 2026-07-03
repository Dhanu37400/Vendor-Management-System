import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth/auth'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ApprovalTab } from './_components/approval-tab'

export default async function InvoiceDetailPage({
  params
}: {
  params: Promise<{ invoiceId: string }>
}) {
  await requirePermission(PERMISSIONS.INVOICES_READ)
  
  const { invoiceId } = await params
  
  const [invoice, workflow, session] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        vendor: true,
        submitter: true
      }
    }),
    prisma.approvalWorkflow.findFirst({
      where: {
        entityType: 'INVOICE',
        entityId: invoiceId
      },
      include: {
        steps: {
          include: {
            assignedToRole: true,
            decider: true
          },
          orderBy: { stepNumber: 'asc' }
        },
        workflowDefinition: true
      }
    }),
    auth()
  ])
  
  if (!invoice) notFound()
  
  const statusColors = {
    Submitted: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Rejected: 'bg-red-100 text-red-800',
    Paid: 'bg-blue-100 text-blue-800',
  }
  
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
                <BreadcrumbPage>{invoice.invoiceNumber}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">{invoice.invoiceNumber}</h2>
            <p className="text-muted-foreground">{invoice.vendor.businessName}</p>
          </div>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColors[invoice.status as keyof typeof statusColors] || statusColors.Submitted}`}>
            {invoice.status}
          </span>
        </div>
        
        <Tabs defaultValue="details" className="w-full">
          <TabsList>
            <TabsTrigger value="details">Invoice Details</TabsTrigger>
            <TabsTrigger value="approvals">Approvals</TabsTrigger>
          </TabsList>
          
          <TabsContent value="details" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Invoice Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Invoice Number</p>
                    <p className="font-medium">{invoice.invoiceNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Invoice Date</p>
                    <p className="font-medium">{new Date(invoice.invoiceDate).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Vendor</p>
                    <p className="font-medium">{invoice.vendor.businessName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Submitted By</p>
                    <p className="font-medium">{invoice.submitter.name || invoice.submitter.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Invoice Amount</p>
                    <p className="font-medium">₹{invoice.invoiceAmount.toString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">SGST</p>
                    <p className="font-medium">₹{invoice.sgstAmount?.toString() || '0.00'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">CGST</p>
                    <p className="font-medium">₹{invoice.cgstAmount?.toString() || '0.00'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">IGST</p>
                    <p className="font-medium">₹{invoice.igstAmount?.toString() || '0.00'}</p>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-sm text-muted-foreground">Total Amount</p>
                    <p className="font-medium text-lg">₹{invoice.totalAmount.toString()}</p>
                  </div>
                  {invoice.description && (
                    <div className="md:col-span-2">
                      <p className="text-sm text-muted-foreground">Description</p>
                      <p className="font-medium">{invoice.description}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Timestamps</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Submitted At</p>
                    <p className="font-medium">{new Date(invoice.submittedAt).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Last Updated</p>
                    <p className="font-medium">{new Date(invoice.updatedAt).toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="approvals">
            <ApprovalTab
              workflow={workflow}
              currentUserId={session?.user?.id || ''}
              currentUserRoleId={session?.user?.roleId || null}
            />
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}
