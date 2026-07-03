import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🔧 Creating Finance Lead user...')

  const financeLeadRole = await prisma.role.findUnique({
    where: { name: 'Finance Lead' }
  })

  if (!financeLeadRole) {
    console.error('❌ Finance Lead role not found. Run seed first.')
    process.exit(1)
  }

  const email = 'financelead@vms.local'
  const password = 'password123'
  const hashedPassword = await bcrypt.hash(password, 10)

  const existingUser = await prisma.user.findUnique({
    where: { email }
  })

  if (existingUser) {
    console.log('⚠️  User already exists. Updating role...')
    await prisma.user.update({
      where: { email },
      data: {
        roleId: financeLeadRole.id,
        role: 'INTERNAL'
      }
    })
  } else {
    await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: 'Finance Lead',
        role: 'INTERNAL',
        roleId: financeLeadRole.id
      }
    })
  }

  console.log('✅ Finance Lead user created successfully!')
  console.log('📧 Email:', email)
  console.log('🔑 Password:', password)
  console.log('👤 Role: Finance Lead')
}

main()
  .catch((e) => {
    console.error('❌ Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
