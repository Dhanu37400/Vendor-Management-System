import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🔧 Creating Account Manager user...')

  const accountManagerRole = await prisma.role.findUnique({
    where: { name: 'Account Manager' }
  })

  if (!accountManagerRole) {
    console.error('❌ Account Manager role not found. Run seed first.')
    process.exit(1)
  }

  const email = 'accountmanager@vms.local'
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
        roleId: accountManagerRole.id,
        role: 'INTERNAL'
      }
    })
  } else {
    await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: 'Account Manager',
        role: 'INTERNAL',
        roleId: accountManagerRole.id
      }
    })
  }

  console.log('✅ Account Manager user created successfully!')
  console.log('📧 Email:', email)
  console.log('🔑 Password:', password)
  console.log('👤 Role: Account Manager')
}

main()
  .catch((e) => {
    console.error('❌ Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
