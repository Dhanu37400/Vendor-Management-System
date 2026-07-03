import { prisma } from '@/lib/db'
import { Permission } from './permissions'
import { auth } from './auth'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

export async function hasPermission(
  userId: string,
  permission: Permission
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRole: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  })

  if (!user?.userRole) return false

  const userPermissions = user.userRole.permissions.map(rp => rp.permission.name)
  return userPermissions.includes(permission)
}

export async function hasAnyPermission(
  userId: string,
  permissions: Permission[]
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRole: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  })

  if (!user?.userRole) return false

  const userPermissions = user.userRole.permissions.map(rp => rp.permission.name)
  return permissions.some(p => userPermissions.includes(p))
}

export async function hasAllPermissions(
  userId: string,
  permissions: Permission[]
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRole: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  })

  if (!user?.userRole) return false

  const userPermissions = user.userRole.permissions.map(rp => rp.permission.name)
  return permissions.every(p => userPermissions.includes(p))
}

export async function getUserPermissions(userId: string): Promise<Permission[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRole: {
        include: {
          permissions: {
            include: {
              permission: true
            }
          }
        }
      }
    }
  })

  if (!user?.userRole) return []

  return user.userRole.permissions.map(rp => rp.permission.name as Permission)
}

export async function requirePermission(permission: Permission) {
  const session = await auth()
  
  if (!session?.user?.id) {
    throw new Error('Unauthorized')
  }

  const hasAccess = await hasPermission(session.user.id, permission)
  
  await logAudit({
    userId: session.user.id,
    action: AuditAction.PermissionCheck,
    entityType: AuditEntity.Permission,
    entityId: permission,
    status: hasAccess ? AuditStatus.Success : AuditStatus.Failure,
    metadata: { permission, result: hasAccess }
  })

  if (!hasAccess) {
    throw new Error('Forbidden')
  }
}

export function hasPermissionFromSession(
  session: { user: { permissions?: string[] } } | null,
  permission: Permission
): boolean {
  return session?.user?.permissions?.includes(permission) ?? false
}
