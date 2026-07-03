// One-shot setup for the "Step 1 → initiator's superior" feature.
//   1. Patches the Vendor Registration Approval workflow definition: step 1 gains
//      `assigneeType: 'INITIATOR_SUPERIOR'` and is renamed to "Reporting Manager Approval".
//   2. Upserts two demo users mapped to the mock-hierarchy fixtures:
//        - initiator.159@example.in (employeeId='159')
//        - superior.184@example.in  (employeeId='184')  ← also Branch Manager role
//
// Run with:  node scripts/setup-hierarchy-superior.js

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  const branchManagerRole = await prisma.role.findUnique({ where: { name: 'Branch Manager' } })
  const procurementManagerRole = await prisma.role.findUnique({ where: { name: 'Procurement Manager' } })

  if (!branchManagerRole || !procurementManagerRole) {
    throw new Error('Branch Manager and/or Procurement Manager role missing — run npx prisma db seed first')
  }

  const newSteps = [
    {
      stepNumber: 1,
      stepName: 'Reporting Manager Approval',
      approverRoleId: branchManagerRole.id,
      escalationDays: 2,
      assigneeType: 'INITIATOR_SUPERIOR',
    },
    {
      stepNumber: 2,
      stepName: 'Procurement Manager Approval',
      approverRoleId: procurementManagerRole.id,
      escalationDays: 3,
    },
  ]

  const def = await prisma.workflowDefinition.update({
    where: { name: 'Vendor Registration Approval' },
    data: { steps: newSteps },
  })
  console.log(`Updated workflow definition ${def.id} (${def.name}); step 1 assigneeType=INITIATOR_SUPERIOR`)

  const demoPassword = await bcrypt.hash('Password@123', 10)

  const initiator = await prisma.user.upsert({
    where: { email: 'initiator.159@example.in' },
    update: { employeeId: '159' },
    create: {
      email: 'initiator.159@example.in',
      name: 'Ananth Subramanian',
      employeeId: '159',
      password: demoPassword,
      role: 'INTERNAL',
      roleId: branchManagerRole.id,
      emailVerified: new Date(),
    },
  })
  console.log(`Upserted initiator user id=${initiator.id} email=${initiator.email} employeeId=${initiator.employeeId}`)

  const superior = await prisma.user.upsert({
    where: { email: 'superior.184@example.in' },
    update: { employeeId: '184' },
    create: {
      email: 'superior.184@example.in',
      name: 'Krishnan Ramchandran',
      employeeId: '184',
      password: demoPassword,
      role: 'INTERNAL',
      roleId: branchManagerRole.id,
      emailVerified: new Date(),
    },
  })
  console.log(`Upserted superior user  id=${superior.id} email=${superior.email} employeeId=${superior.employeeId}`)
  console.log('\nLogin credentials for both demo users: password = "Password@123"')
}

main()
  .catch((e) => {
    console.error('Setup failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
