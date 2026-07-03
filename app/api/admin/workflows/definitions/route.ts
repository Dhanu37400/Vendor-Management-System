import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { auth } from '@/lib/auth/auth'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

export async function GET() {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const definitions = await prisma.workflowDefinition.findMany({
      orderBy: { createdAt: 'desc' }
    })
    
    return NextResponse.json(definitions)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, entityType, description, steps } = body

    if (!name || !entityType || !Array.isArray(steps) || steps.length < 2) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const definition = await prisma.workflowDefinition.create({
      data: { name, entityType, description, steps }
    })

    await logAudit({
      userId: session.user.id,
      action: AuditAction.CreateWorkflowDefinition,
      entityType: AuditEntity.WorkflowDefinition,
      entityId: definition.id,
      status: AuditStatus.Success,
      newValues: { name, entityType, stepsCount: steps.length }
    })

    return NextResponse.json(definition)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
