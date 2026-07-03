import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { auth } from '@/lib/auth/auth'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const { id } = await params
    const definition = await prisma.workflowDefinition.findUnique({
      where: { id }
    })

    if (!definition) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    return NextResponse.json(definition)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { name, description, steps, isActive } = body

    const definition = await prisma.workflowDefinition.update({
      where: { id },
      data: { name, description, steps, isActive }
    })

    await logAudit({
      userId: session.user.id,
      action: AuditAction.UpdateWorkflowDefinition,
      entityType: AuditEntity.WorkflowDefinition,
      entityId: id,
      status: AuditStatus.Success,
      newValues: { name, isActive }
    })

    return NextResponse.json(definition)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    
    await prisma.workflowDefinition.update({
      where: { id },
      data: { isActive: false }
    })

    await logAudit({
      userId: session.user.id,
      action: AuditAction.DeleteWorkflowDefinition,
      entityType: AuditEntity.WorkflowDefinition,
      entityId: id,
      status: AuditStatus.Success
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
