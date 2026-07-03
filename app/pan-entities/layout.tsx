import { auth } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { AppSidebar } from '@/components/dashboard/app-sidebar'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { NextAuthProvider } from '@/components/providers/session-provider'

export default async function PanEntitiesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  
  if (!session) {
    redirect('/login')
  }

  return (
    <NextAuthProvider>
      <SidebarProvider>
        <AppSidebar user={{ name: session.user.name || '', email: session.user.email || '', role: session.user.role }} />
        <SidebarInset>
          {children}
        </SidebarInset>
      </SidebarProvider>
    </NextAuthProvider>
  )
}
