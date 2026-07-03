import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Card } from '@/components/ui/card'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { H2, Body } from '@/components/ui/typography'

export default async function WorkflowsPage() {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE)

  const definitions = await prisma.workflowDefinition.findMany({
    orderBy: { createdAt: 'desc' }
  })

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
                <BreadcrumbLink href="/admin/roles">Settings</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Workflow Definitions</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
    <div className="flex flex-1 flex-col gap-2 p-2">
      <div>
        <H2>Workflow Definitions</H2>
        <Body>Manage approval workflows for vendors, invoices, and change requests</Body>
      </div>

      <div className="grid gap-4">
        {definitions.map((def) => {
          const steps = def.steps as Array<{ stepNumber: number; stepName: string; escalationDays?: number }>
          return (
            <Card key={def.id} className="p-6">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">{def.name}</h3>
                  <p className="text-sm text-muted-foreground">{def.description}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs px-2 py-1 rounded bg-secondary">{def.entityType}</span>
                    <span className={`text-xs px-2 py-1 rounded ${def.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                      {def.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium">Approval Steps:</p>
                <ol className="space-y-1">
                  {steps.map((step) => (
                    <li key={step.stepNumber} className="text-sm text-muted-foreground flex items-center gap-2">
                      <span className="font-medium">{step.stepNumber}.</span>
                      <span>{step.stepName}</span>
                      {step.escalationDays && (
                        <span className="text-xs text-orange-600">({step.escalationDays} days SLA)</span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
    </>
  )
}
