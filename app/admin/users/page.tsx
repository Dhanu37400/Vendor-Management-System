import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { userService } from '@/lib/services/user.service'
import { roleRepository } from '@/lib/repositories/role.repository'
import { UserListClient } from './_components/user-list-client'
import { H2, Body } from '@/components/ui/typography'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'


export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; role?: string; status?: string; q?: string }>
}) {
  await requirePermission(PERMISSIONS.USERS_MANAGE)

  const { page, role, status, q } = await searchParams
  const currentPage = Number(page) || 1
  const searchTerm = q?.trim() ?? ''

  const [{ users, total, totalPages }, roles] = await Promise.all([
    userService.listUsersForAdmin({
      page: currentPage,
      pageSize: 10,
      roleId: role,
      status: status === 'active' || status === 'inactive' ? status : undefined,
      searchTerm,
    }),
    roleRepository.findAll(),
  ])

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
                <BreadcrumbPage>Users</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-2 p-2">
        <div>
          <H2>User Management</H2>
          <Body>Manage system users and their access.</Body>
        </div>
        <UserListClient
          users={users}
          roles={roles}
          currentPage={currentPage}
          totalPages={totalPages}
          total={total}
          roleFilter={role || 'all'}
          statusFilter={status || 'all'}
          searchTerm={searchTerm}
        />
      </div>
    </>
  )
}
