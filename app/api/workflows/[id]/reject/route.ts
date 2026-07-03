import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { rejectStep, canApproveStep } from '@/lib/workflow/workflow-engine'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { stepId, comments } = body

    if (!stepId || !comments) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const canApprove = await canApproveStep(session.user.id, stepId)
    if (!canApprove) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const workflow = await rejectStep({
      workflowId: id,
      stepId,
      userId: session.user.id,
      comments
    })

    return NextResponse.json(workflow)
  } catch (error) {
    console.error('Rejection error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
