import { auth } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { getPendingApprovals } from '@/lib/workflow/workflow-engine'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import Link from 'next/link'
import { H2, Body } from '@/components/ui/typography'

export default async function ApprovalsPage() {
  try {
    await requirePermission(PERMISSIONS.APPROVALS_READ)
  } catch (error) {
    redirect('/unauthorized')
  }
  
  const session = await auth()

  const pendingSteps = await getPendingApprovals(session?.user?.id || '')

  const vendorApprovals = pendingSteps.filter(s => s.workflow.entityType === 'VENDOR_REGISTRATION')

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
                <BreadcrumbPage>My Approvals</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <H2>My Pending Approvals</H2>
          <Body>Items awaiting your approval</Body>
        </div>

        {pendingSteps.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">No pending approvals</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {vendorApprovals.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Vendor Approvals ({vendorApprovals.length})</CardTitle>
                  <CardDescription>Vendor registrations awaiting your approval</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {vendorApprovals.map(step => (
                      <div key={step.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-medium">{step.stepName}</p>
                          <p className="text-sm text-muted-foreground">
                            Workflow: {step.workflow.workflowDefinition.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Created: {new Date(step.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">Pending</Badge>
                          <Link href={`/vendors/${step.workflow.entityId}?tab=approvals`}>
                            <Button size="sm">Review</Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </>
  )
}
