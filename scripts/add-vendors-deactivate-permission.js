// One-off idempotent script to add the `vendors:deactivate` permission and
// assign it to the Admin and Procurement Manager roles. Use this when the
// Prisma seed runner is unavailable (e.g. Node 24 + ts-node/esm cycle).
//
//   node scripts/add-vendors-deactivate-permission.js
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

const PERMISSION = {
  name: 'vendors:deactivate',
  module: 'vendors',
  action: 'deactivate',
  description: 'Deactivate vendors in bulk',
}
const ROLES = ['Admin', 'Procurement Manager']

async function main() {
  const permission = await prisma.permission.upsert({
    where: { name: PERMISSION.name },
    update: {},
    create: PERMISSION,
  })
  console.log(`✓ Permission ready: ${permission.name} (${permission.id})`)

  for (const roleName of ROLES) {
    const role = await prisma.role.findUnique({ where: { name: roleName } })
    if (!role) {
      console.warn(`⚠ Role not found, skipping: ${roleName}`)
      continue
    }
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: role.id, permissionId: permission.id },
      },
      update: {},
      create: { roleId: role.id, permissionId: permission.id },
    })
    console.log(`✓ Assigned ${permission.name} to role: ${roleName}`)
  }
}

main()
  .catch((err) => {
    console.error('Failed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
