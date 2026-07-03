'use server'

import { auth } from '@/lib/auth/auth'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { requirePermission } from '@/lib/auth/rbac'
import { userService } from '@/lib/services/user.service'
import { revalidatePath } from 'next/cache'

export async function toggleUserStatus(userId: string, isActive: boolean) {
  await requirePermission(PERMISSIONS.USERS_MANAGE)

  const session = await auth()
  if (!session?.user) {
    throw new Error('User not authenticated')
  }

  await userService.toggleStatus({ userId, isActive, actorId: session.user.id })

  revalidatePath('/admin/users')

  return { success: true }
}

export async function updateUserRole(userId: string, newRoleId: string) {
  await requirePermission(PERMISSIONS.USERS_MANAGE)

  const session = await auth()
  if (!session?.user) {
    throw new Error('User not authenticated')
  }

  await userService.updateRole({ userId, newRoleId, actorId: session.user.id })

  revalidatePath('/admin/users')

  return { success: true }
}
