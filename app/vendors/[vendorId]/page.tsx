import { notFound } from 'next/navigation'
import { auth } from '@/lib/auth/auth'
import { requirePermission, hasPermissionFromSession } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { vendorService } from '@/lib/services/vendor.service'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ApprovalTab } from './_components/approval-tab'
import { ChangesTab } from './_components/changes-tab'
import { VendorDetailsTab } from './_components/vendor-details-tab'
import { BankDetailsTab } from './_components/bank-details-tab'
import { PaygroupDetailsTab } from './_components/paygroup-details-tab'
import { OtherDetailsTab } from './_components/other-details-tab'
import { DocumentsTab } from './_components/documents-tab'
import { RiskDetailsTab } from './_components/risk-details-tab'
import { QueryManagementTab } from './_components/query-management-tab'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

export default async function VendorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ vendorId: string }>
  searchParams?: Promise<{ tab?: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_READ)

  const { vendorId } = await params
  const sp = searchParams ? await searchParams : undefined
  const initialTab = sp?.tab
  
  const [view, session] = await Promise.all([
    vendorService.getDetailViewData(vendorId),
    auth(),
  ])

  if (!view.vendor) notFound()

  const { vendor, workflows, pendingUpdateDiff } = view
  const showQueriesTab = hasPermissionFromSession(session, PERMISSIONS.QUERIES_READ)

  const validTabs = new Set([
    'vendor-details',
    'bank',
    'paygroup',
    'other',
    'documents',
    'risk-details',
    'approvals',
    ...(pendingUpdateDiff ? ['changes'] : []),
    ...(showQueriesTab ? ['queries'] : []),
  ])
  const defaultTab = initialTab && validTabs.has(initialTab) ? initialTab : 'vendor-details'

  const statusColors: Record<string, string> = {
    [VENDOR_STATUS.ACTIVE]: 'bg-green-100 text-green-800',
    [VENDOR_STATUS.PENDING_REVIEW]: 'bg-yellow-100 text-yellow-800',
    [VENDOR_STATUS.INACTIVE]: 'bg-gray-100 text-gray-800',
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
                <BreadcrumbLink href="/vendors">Vendors</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{vendor.businessName}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">{vendor.businessName}</h2>
          </div>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColors[vendor.status] ?? statusColors[VENDOR_STATUS.INACTIVE]}`}>
            {vendor.status}
          </span>
        </div>
        
        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList>
            <TabsTrigger value="vendor-details">Vendor Details</TabsTrigger>
            <TabsTrigger value="bank">Bank Details</TabsTrigger>
            <TabsTrigger value="paygroup">Paygroup Details</TabsTrigger>
            <TabsTrigger value="other">Other Details</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="risk-details">Risk Details</TabsTrigger>
            <TabsTrigger value="approvals">Approvals</TabsTrigger>
            {pendingUpdateDiff && <TabsTrigger value="changes">Changes</TabsTrigger>}
            {showQueriesTab && <TabsTrigger value="queries">Query Management</TabsTrigger>}
          </TabsList>
          
          <TabsContent value="vendor-details" className="space-y-4">
            <VendorDetailsTab vendor={vendor} />
          </TabsContent>
          
          <TabsContent value="bank">
            <BankDetailsTab accounts={vendor.bankAccounts} />
          </TabsContent>
          
          <TabsContent value="paygroup">
            <PaygroupDetailsTab vendor={vendor} />
          </TabsContent>
          
          <TabsContent value="other">
            <OtherDetailsTab profile={vendor.profile} />
          </TabsContent>
          
          <TabsContent value="documents">
            <DocumentsTab documents={vendor.documents} />
          </TabsContent>

          <TabsContent value="risk-details">
            <RiskDetailsTab profile={vendor.profile} />
          </TabsContent>

          <TabsContent value="approvals">
            <ApprovalTab
              workflows={workflows}
              currentUserId={session?.user?.id || ''}
              currentUserRoleId={session?.user?.roleId || null}
            />
          </TabsContent>

          {pendingUpdateDiff && (
            <TabsContent value="changes">
              <ChangesTab
                diff={pendingUpdateDiff.diff}
                submittedBy={pendingUpdateDiff.submittedBy}
                submittedAt={pendingUpdateDiff.submittedAt}
              />
            </TabsContent>
          )}

          {showQueriesTab && (
            <TabsContent value="queries">
              <QueryManagementTab vendorId={vendorId} session={session} />
            </TabsContent>
          )}

        </Tabs>
      </div>
    </>
  )
}
