import { auth } from '@/lib/auth/auth'
import { getPendingApprovals } from '@/lib/workflow/workflow-engine'
import { Button } from '@/components/ui/button'
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ApprovalActionsList } from '@/components/dashboard/approval-actions-list'
import { OpenQueriesWidget } from './_components/open-queries-widget'
import { getOpenQueryCountForUser } from '@/app/_actions/queries'
import { hasPermissionFromSession } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import Link from 'next/link'

export default async function DashboardPage() {
  const session = await auth()
  const userId = session?.user.id || ''
  const canSeeQueries = hasPermissionFromSession(session, PERMISSIONS.QUERIES_READ)

  const [pendingApprovals, openQueriesCount] = await Promise.all([
    getPendingApprovals(userId),
    canSeeQueries && userId ? getOpenQueryCountForUser(userId) : Promise.resolve(0),
  ])

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-kotak-grey2 bg-white">
        <div className="flex items-center gap-2 px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage className="text-kotak-black font-medium">Dashboard</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col p-5 bg-white">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-2xl font-semibold text-kotak-black m-0">Initiator Dashboard</h3>
            <p className="text-[13px] text-kotak-grey1 m-0 mt-1">Good morning, {session?.user.name}. {pendingApprovals.length} requests need movement today.</p>
          </div>
          <Button asChild className="bg-kotak-red hover:bg-kotak-red5 text-white rounded-xl px-4 py-3 text-[13px] font-bold">
            <Link href="/vendors/create">Create Vendor Request</Link>
          </Button>
        </div>

        {/* Metric Cards */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          <div className="bg-white border border-[rgba(0,0,0,0.07)] rounded-2xl p-4 shadow-[0_6px_18px_rgba(0,0,0,0.04)]">
            <div className="text-[11px] uppercase tracking-wider text-kotak-grey1 mb-2">Drafts</div>
            <div className="text-2xl font-bold text-kotak-black">09</div>
          </div>
          <div className="bg-white border border-[rgba(0,0,0,0.07)] rounded-2xl p-4 shadow-[0_6px_18px_rgba(0,0,0,0.04)]">
            <div className="text-[11px] uppercase tracking-wider text-kotak-grey1 mb-2">Awaiting Vendor</div>
            <div className="text-2xl font-bold text-kotak-black">06</div>
          </div>
          <div className="bg-white border border-[rgba(0,0,0,0.07)] rounded-2xl p-4 shadow-[0_6px_18px_rgba(0,0,0,0.04)]">
            <div className="text-[11px] uppercase tracking-wider text-kotak-grey1 mb-2">Clarifications</div>
            <div className="text-2xl font-bold text-kotak-black">
              {String(openQueriesCount).padStart(2, '0')}
            </div>
          </div>
          <div className="bg-white border border-[rgba(0,0,0,0.07)] rounded-2xl p-4 shadow-[0_6px_18px_rgba(0,0,0,0.04)]">
            <div className="text-[11px] uppercase tracking-wider text-kotak-grey1 mb-2">Aging &gt; 3 Days</div>
            <div className="text-2xl font-bold text-kotak-black">03</div>
          </div>
        </div>

        {/* Workspace Grid */}
        <div className="grid grid-cols-[1.25fr_0.85fr] gap-4">
          <ApprovalActionsList approvals={pendingApprovals} />
          
          {/* Side Panel */}
          <div className="bg-white border border-[rgba(0,0,0,0.08)] rounded-[18px] p-4">
            <h4 className="text-[15px] font-semibold text-kotak-black m-0 mb-3">What Needs Attention</h4>
            <div className="space-y-3">
              <div className="h-2.5 rounded-full bg-[#eceef0]"></div>
              <div className="h-2.5 rounded-full bg-[#eceef0] w-[68%]"></div>
              <div className="h-2.5 rounded-full bg-[#eceef0] w-[42%]"></div>
              <div className="p-4 rounded-[18px] bg-gradient-to-br from-white to-[#fff6f6] border border-[rgba(255,0,0,0.12)] mt-4">
                <strong className="block text-[13px] uppercase tracking-wider text-kotak-red5 mb-1.5">Next best action</strong>
                <h4 className="text-2xl font-semibold text-kotak-blue m-0 mb-1.5">Fix one blocked request</h4>
                <p className="text-[13px] text-kotak-grey1 leading-relaxed m-0">Highlight the reason, affected fields, and direct resubmission path without opening multiple screens.</p>
              </div>
            </div>
            <OpenQueriesWidget session={session} />
          </div>
        </div>
      </div>
    </>
  )
}
