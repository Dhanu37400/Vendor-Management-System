import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { notFound } from 'next/navigation'
import { PermissionsForm } from './permissions-form'
import { MODULES } from '@/lib/auth/permissions'

export default async function RolePermissionsPage({
  params,
}: {
  params: Promise<{ roleId: string }>
}) {
  const { roleId } = await params
  
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: {
      permissions: {
        include: {
          permission: true
        }
      }
    }
  })
  
  if (!role) {
    notFound()
  }
  
  const allPermissions = await prisma.permission.findMany({
    orderBy: [
      { module: 'asc' },
      { action: 'asc' }
    ]
  })
  
  const permissionsByModule = Object.values(MODULES).reduce((acc, module) => {
    acc[module] = allPermissions.filter(p => p.module === module)
    return acc
  }, {} as Record<string, typeof allPermissions>)
  
  const currentPermissionIds = role.permissions.map(rp => rp.permission.id)
  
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
                <BreadcrumbLink href="/admin/roles">Roles</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{role.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <h2 className="text-3xl font-bold">{role.name} Permissions</h2>
          <p className="text-muted-foreground">{role.description}</p>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle>Manage Permissions</CardTitle>
            <CardDescription>
              Select the permissions this role should have
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PermissionsForm
              roleId={role.id}
              permissionsByModule={permissionsByModule}
              currentPermissionIds={currentPermissionIds}
            />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
