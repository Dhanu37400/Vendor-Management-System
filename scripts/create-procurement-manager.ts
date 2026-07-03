import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function createProcurementManager() {
  console.log('🔧 Creating Procurement Manager User\n')

  try {
    const role = await prisma.role.findFirst({
      where: { name: 'Procurement Manager' }
    })

    if (!role) {
      console.error('❌ Procurement Manager role not found. Run seed first:')
      console.error('   npx ts-node prisma/seed.ts')
      process.exit(1)
    }

    const email = 'procurement.manager@vms.local'
    const password = 'password123'
    const hashedPassword = await bcrypt.hash(password, 10)

    const existingUser = await prisma.user.findUnique({
      where: { email }
    })

    if (existingUser) {
      console.log('⚠️  User already exists:', email)
      console.log('   Password:', password)
      return
    }

    const user = await prisma.user.create({
      data: {
        email,
        name: 'Procurement Manager',
        password: hashedPassword,
        role: 'INTERNAL',
        roleId: role.id,
        emailVerified: new Date()
      }
    })

    console.log('✅ Procurement Manager created successfully!\n')
    console.log('📋 Login Credentials:')
    console.log('   Email:', email)
    console.log('   Password:', password)
    console.log('   Role:', role.name)
    console.log('\n🔗 Login at: http://localhost:3000/login')

  } catch (error) {
    console.error('❌ Error:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

createProcurementManager()
