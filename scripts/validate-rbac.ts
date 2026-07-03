import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function validateRBAC() {
  console.log('🔍 Validating RBAC Implementation...\n')
  
  const roles = await prisma.role.findMany()
  console.log(`✅ Roles: ${roles.length} roles found`)
  roles.forEach(role => {
    console.log(`   - ${role.name} (${role.isSystemRole ? 'System' : 'Custom'})`)
  })
  
  const permissions = await prisma.permission.findMany()
  console.log(`\n✅ Permissions: ${permissions.length} permissions found`)
  
  const permissionsByModule = permissions.reduce((acc, p) => {
    acc[p.module] = (acc[p.module] || 0) + 1
    return acc
  }, {} as Record<string, number>)
  
  Object.entries(permissionsByModule).forEach(([module, count]) => {
    console.log(`   - ${module}: ${count} permissions`)
  })
  
  const rolePermissions = await prisma.rolePermission.findMany()
  console.log(`\n✅ Role-Permission Mappings: ${rolePermissions.length} mappings found`)
  
  for (const role of roles) {
    const perms = await prisma.rolePermission.count({
      where: { roleId: role.id }
    })
    console.log(`   - ${role.name}: ${perms} permissions`)
  }
  
  const usersWithRoles = await prisma.user.count({
    where: { roleId: { not: null } }
  })
  const totalUsers = await prisma.user.count()
  console.log(`\n✅ Users: ${usersWithRoles}/${totalUsers} users have roles assigned`)
  
  const auditLogs = await prisma.auditLog.count()
  console.log(`\n✅ Audit Logs: ${auditLogs} entries`)
  
  console.log('\n✨ RBAC validation complete!')
}

validateRBAC()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
