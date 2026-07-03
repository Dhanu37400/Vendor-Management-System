import { auth } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { hasPermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { AppSidebar } from '@/components/dashboard/app-sidebar'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { NextAuthProvider } from '@/components/providers/session-provider'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  
  if (!session?.user?.id) {
    redirect('/login')
  }
  
  return (
    <NextAuthProvider>
      <SidebarProvider>
        <AppSidebar user={{ name: session.user.name || '', email: session.user.email || '', role: session.user.role }} />
        <SidebarInset>
          <div className="flex flex-1 flex-col gap-4 p-4">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </NextAuthProvider>
  )
}
