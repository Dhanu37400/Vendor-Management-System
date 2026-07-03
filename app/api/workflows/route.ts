import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const workflows = await prisma.approvalWorkflow.findMany({
      where: { createdBy: session.user.id },
      include: {
        workflowDefinition: true,
        steps: { orderBy: { stepNumber: 'asc' } }
      },
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json(workflows)
  } catch (error) {
    console.error('Workflows list error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
