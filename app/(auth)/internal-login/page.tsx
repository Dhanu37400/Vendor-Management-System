import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Image from 'next/image'
import Link from 'next/link'
import { signIn } from '@/lib/auth/auth'

export default function InternalLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-4">
          <div className="flex justify-center">
            <Image
              src="/kotak-logo.png"
              alt="Kotak Logo"
              width={120}
              height={60}
              priority
              className="h-auto w-auto"
            />
          </div>
          <div className="space-y-2 text-center">
            <CardTitle>Internal User Login</CardTitle>
            <CardDescription>
              Sign in with your corporate Microsoft account
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            action={async () => {
              'use server'
              await signIn('azure-ad', { redirectTo: '/dashboard' })
            }}
          >
            <Button type="submit" className="w-full" size="lg">
              <svg className="mr-2 h-5 w-5" viewBox="0 0 23 23">
                <path fill="#f3f3f3" d="M0 0h23v23H0z"/>
                <path fill="#f35325" d="M1 1h10v10H1z"/>
                <path fill="#81bc06" d="M12 1h10v10H12z"/>
                <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                <path fill="#ffba08" d="M12 12h10v10H12z"/>
              </svg>
              Sign in with Microsoft
            </Button>
          </form>
          
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or
              </span>
            </div>
          </div>
          
          <p className="text-center text-sm text-muted-foreground">
            Are you a vendor?{' '}
            <Link href="/login" className="text-primary hover:underline font-medium">
              Login here
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
