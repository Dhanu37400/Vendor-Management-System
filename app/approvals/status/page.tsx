import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { redirect } from 'next/navigation'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { WorkflowStatusClient } from './_components/workflow-status-client'
import { H2, Body } from '@/components/ui/typography'

export default async function WorkflowStatusPage() {
  try {
    await requirePermission(PERMISSIONS.APPROVALS_READ)
  } catch (error) {
    redirect('/unauthorized')
  }
  
  const workflows = await prisma.approvalWorkflow.findMany({
    where: { entityType: 'VENDOR_REGISTRATION' },
    include: {
      workflowDefinition: true,
      creator: { select: { name: true, email: true } },
      steps: {
        include: {
          assignedToRole: { select: { name: true } },
          assignedToUser: { select: { name: true, email: true } },
          decider: { select: { name: true } }
        },
        orderBy: { stepNumber: 'asc' }
      }
    },
    orderBy: { startedAt: 'desc' }
  })
  
  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' }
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
                <BreadcrumbLink href="/approvals">Approvals</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Workflow Status</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <H2>Workflow Status</H2>
          <p className="text-muted-foreground">Monitor all approval workflows</p>
        </div>
        
        <WorkflowStatusClient workflows={workflows} users={users} />
      </div>
    </>
  )
}
