import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import AzureADProvider from 'next-auth/providers/azure-ad'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { getUserPermissions } from './rbac'

export const authOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'jwt' as const },
  pages: {
    signIn: '/login',
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string }
        })

        if (!user || !user.password) {
          return null
        }

        if (!user.isActive) {
          return null
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password as string,
          user.password
        )

        if (!isPasswordValid) {
          return null
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          provider: 'credentials'
        }
      }
    }),
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID!,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      issuer: `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID || 'organizations'}/v2.0`,
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          scope: 'openid profile email User.Read'
        }
      }
    })
  ],
  callbacks: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async signIn({ user, account }: any) {
      if (account?.provider === 'azure-ad') {
        const existingUser = await prisma.user.findUnique({
          where: { email: user.email! }
        })

        if (!existingUser) {
          const adminEmails = ['admin@company.com']
          const role = adminEmails.includes(user.email!.toLowerCase()) ? 'ADMIN' : 'INTERNAL'
          
          const roleRecord = await prisma.role.findFirst({
            where: { name: role === 'ADMIN' ? 'Admin' : 'unknown' }
          })
          
          await prisma.user.create({
            data: {
              email: user.email!,
              name: user.name || '',
              password: '',
              role: role,
              roleId: roleRecord?.id,
              emailVerified: new Date(),
              image: user.image || null
            }
          })
        }
      }
      return true
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async jwt({ token, user, account, trigger }: any) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.provider = account?.provider || 'credentials' as string
      }
      
      if (!token.role && token.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          include: { userRole: true }
        })
        if (dbUser) {
          token.role = dbUser.role
          token.roleId = dbUser.roleId || undefined
        }
      }
      
      if (trigger === 'signIn' || !token.permissions) {
        if (token.id) {
          const permissions = await getUserPermissions(token.id as string)
          token.permissions = permissions
          
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { roleId: true }
          })
          token.roleId = dbUser?.roleId || undefined
        }
      }
      
      return token
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async session({ session, token }: any) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.roleId = token.roleId as string
        session.user.permissions = (token.permissions as string[]) || []
        session.user.provider = token.provider as string
      }
      return session
    }
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth(authOptions as any)
