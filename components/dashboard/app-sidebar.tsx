'use client'

import * as React from 'react'
import Image from 'next/image'
import { Building2, FileText, Users, Settings, LayoutDashboard, FileCheck, MessageSquare, type LucideIcon } from 'lucide-react'
import { NavMain } from './nav-main'
import { NavUser } from './nav-user'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from '@/components/ui/sidebar'
import { PERMISSIONS, Permission } from '@/lib/auth/permissions'
import { usePermissions, useHasAnyPermission } from '@/hooks/use-permissions'

type NavItem = {
  title: string
  url: string
  icon?: LucideIcon
  isActive?: boolean
  items?: { title: string; url: string; permissions?: Permission[] }[]
  permissions?: Permission[]
}

const allNavItems: NavItem[] = [
  {
    title: 'Dashboard',
    url: '/dashboard',
    icon: LayoutDashboard,
    isActive: true,
  },
  {
    title: 'Vendors',
    url: '#',
    icon: Building2,
    permissions: [PERMISSIONS.VENDORS_READ],
    items: [
      { title: 'Vendors', url: '/pan-entities', permissions: [PERMISSIONS.VENDORS_READ] },
      { title: 'All Sites', url: '/vendors', permissions: [PERMISSIONS.VENDORS_READ] },
      { title: 'Create Site', url: '/vendors/create', permissions: [PERMISSIONS.VENDORS_CREATE] },
      { title: 'Pending Review', url: '/vendors/review', permissions: [PERMISSIONS.VENDORS_APPROVE] },
      { title: 'Vendor Invitations', url: '/vendors/invitations', permissions: [PERMISSIONS.VENDORS_CREATE, PERMISSIONS.VENDORS_APPROVE] },
      { title: 'Deactivate Vendors', url: '/vendors/deactivation', permissions: [PERMISSIONS.VENDORS_DEACTIVATE] },
    ],
  },
  { 
    title: 'Invoices',
    url: '#',
    icon: FileText,
    permissions: [PERMISSIONS.INVOICES_READ],
    items: [
      { title: 'My Invoices', url: '/invoices', permissions: [PERMISSIONS.INVOICES_READ] },
      { title: 'Submit Invoice', url: '/invoices/submit', permissions: [PERMISSIONS.INVOICES_CREATE] },
    ],
  },
  {
    title: 'Approvals',
    url: '#',
    icon: FileCheck,
    permissions: [PERMISSIONS.APPROVALS_READ],
    items: [
      { title: 'My Approvals', url: '/approvals', permissions: [PERMISSIONS.APPROVALS_READ] },
      { title: 'Workflow Status', url: '/approvals/status', permissions: [PERMISSIONS.APPROVALS_READ] },
    ],
  },
  {
    title: 'Settings',
    url: '#',
    icon: Settings,
    permissions: [PERMISSIONS.SETTINGS_READ, PERMISSIONS.SETTINGS_MANAGE, PERMISSIONS.AUDIT_READ],
    items: [
      { title: 'Roles & Permissions', url: '/admin/roles', permissions: [PERMISSIONS.SETTINGS_MANAGE] },
      { title: 'Users', url: '/admin/users', permissions: [PERMISSIONS.USERS_MANAGE] },
      { title: 'Workflow Definitions', url: '/admin/workflows', permissions: [PERMISSIONS.SETTINGS_MANAGE] },
      { title: 'Audit Logs', url: '/admin/audit-logs', permissions: [PERMISSIONS.AUDIT_READ] },
    ],
  },
]

function useFilteredNavItems() {
  const userPermissions = usePermissions()
  
  return React.useMemo(() => {
    return allNavItems.filter(item => {
      if (!item.permissions) return true
      
      const hasAccess = item.permissions.some(p => userPermissions.includes(p))
      if (!hasAccess) return false
      
      if (item.items) {
        item.items = item.items.filter(subItem => {
          if (!subItem.permissions) return true
          return subItem.permissions.some(p => userPermissions.includes(p))
        })
      }
      
      return true
    })
  }, [userPermissions])
}

export function AppSidebar({ user, ...props }: React.ComponentProps<typeof Sidebar> & { user: { name: string; email: string; role: string } }) {
  const filteredNavItems = useFilteredNavItems()
  
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <div className="flex items-center gap-1 px-2 py-0">
          <Image src="/kotak-logo.png" alt="Kotak" width={128} height={64} quality={100}  />
          <span className="font-semibold text-kotak-red">Vendor Management</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={filteredNavItems} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}