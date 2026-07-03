'use server'

import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth/auth'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { revalidatePath } from 'next/cache'

export async function updateRolePermissions(
  roleId: string,
  permissionIds: string[]
) {
  const session = await auth()
  
  if (!session?.user?.id) {
    throw new Error('Unauthorized')
  }
  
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
    throw new Error('Role not found')
  }
  
  const oldPermissions = role.permissions.map(rp => rp.permission.name)
  
  await prisma.rolePermission.deleteMany({
    where: { roleId }
  })
  
  await prisma.rolePermission.createMany({
    data: permissionIds.map(permissionId => ({
      roleId,
      permissionId,
      createdBy: session.user.id
    }))
  })
  
  const newPermissions = await prisma.permission.findMany({
    where: { id: { in: permissionIds } },
    select: { name: true }
  })
  
  await logAudit({
    userId: session.user.id,
    action: AuditAction.UpdateRolePermissions,
    entityType: AuditEntity.Role,
    entityId: roleId,
    status: AuditStatus.Success,
    oldValues: { permissions: oldPermissions },
    newValues: { permissions: newPermissions.map(p => p.name) },
    metadata: { roleName: role.name }
  })
  
  revalidatePath('/admin/roles')
  revalidatePath(`/admin/roles/${roleId}/permissions`)
}
