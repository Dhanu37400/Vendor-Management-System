'use client'

import { useSession } from 'next-auth/react'
import { Permission } from '@/lib/auth/permissions'

export function useHasPermission(permission: Permission): boolean {
  const { data: session } = useSession()
  return session?.user?.permissions?.includes(permission) ?? false
}

export function useHasAnyPermission(permissions: Permission[]): boolean {
  const { data: session } = useSession()
  return permissions.some(p => session?.user?.permissions?.includes(p)) ?? false
}

export function useHasAllPermissions(permissions: Permission[]): boolean {
  const { data: session } = useSession()
  return permissions.every(p => session?.user?.permissions?.includes(p)) ?? false
}

export function usePermissions(): Permission[] {
  const { data: session } = useSession()
  return (session?.user?.permissions ?? []) as Permission[]
}
