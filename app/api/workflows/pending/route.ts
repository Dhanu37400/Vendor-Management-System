import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { getPendingApprovals } from '@/lib/workflow/workflow-engine'

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const pendingApprovals = await getPendingApprovals(session.user.id)

    return NextResponse.json(pendingApprovals)
  } catch (error) {
    console.error('Pending approvals error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
