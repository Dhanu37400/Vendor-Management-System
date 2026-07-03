import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { entityType, entityId } = body

    if (!entityType || !entityId) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const workflow = await initiateWorkflow({
      entityType,
      entityId,
      createdBy: session.user.id
    })

    return NextResponse.json(workflow)
  } catch (error) {
    console.error('Workflow initiation error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
