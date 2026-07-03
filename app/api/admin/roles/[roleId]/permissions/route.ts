import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { auth } from '@/lib/auth/auth'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roleId: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const { roleId } = await params
    
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    })
    
    if (!role) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 })
    }
    
    return NextResponse.json(role)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ roleId: string }> }
) {
  try {
    await requirePermission(PERMISSIONS.SETTINGS_MANAGE)
    
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    const { roleId } = await params
    
    const body = await request.json()
    const { permissionIds } = body
    
    if (!Array.isArray(permissionIds)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    })
    
    if (!role) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 })
    }
    
    const oldPermissions = role.permissions.map(rp => rp.permission.name)
    
    await prisma.rolePermission.deleteMany({
      where: { roleId }
    })
    
    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId: string) => ({
        roleId,
        permissionId,
        createdBy: session.user.id
      }))
    })
    
    const newPermissions = await prisma.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { name: true }
    })
    
    await logAudit({
      userId: session.user.id,
      action: AuditAction.UpdateRolePermissions,
      entityType: AuditEntity.Role,
      entityId: roleId,
      status: AuditStatus.Success,
      oldValues: { permissions: oldPermissions },
      newValues: { permissions: newPermissions.map(p => p.name) },
      metadata: { roleName: role.name }
    })
    
    const updatedRole = await prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: {
            permission: true
          }
        }
      }
    })
    
    return NextResponse.json(updatedRole)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
