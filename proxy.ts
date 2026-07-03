import { auth } from '@/lib/auth/auth'
import { NextResponse } from 'next/server'

export default auth((req) => {
  const path = req.nextUrl.pathname
  
  if (path.startsWith('/dashboard') && !req.auth) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  if ((path.startsWith('/admin') || path.startsWith('/vendors')) && !req.auth) {
    return NextResponse.redirect(new URL('/login', req.url))
    // Per-page requirePermission(...) handles authorization.
  }
})

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/vendors/:path*']
}
