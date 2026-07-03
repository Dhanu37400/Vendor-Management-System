import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🔧 Creating test users for invoice workflow...\n')

  const password = 'password123'
  const hashedPassword = await bcrypt.hash(password, 10)

  // Create Account Manager
  const accountManagerRole = await prisma.role.findUnique({
    where: { name: 'Account Manager' }
  })

  if (accountManagerRole) {
    const amEmail = 'accountmanager@vms.local'
    const existingAM = await prisma.user.findUnique({ where: { email: amEmail } })
    
    if (!existingAM) {
      await prisma.user.create({
        data: {
          email: amEmail,
          password: hashedPassword,
          name: 'Account Manager',
          role: 'INTERNAL',
          roleId: accountManagerRole.id
        }
      })
      console.log('✅ Account Manager created')
    } else {
      console.log('⚠️  Account Manager already exists')
    }
  }

  // Create Finance Lead
  const financeLeadRole = await prisma.role.findUnique({
    where: { name: 'Finance Lead' }
  })

  if (financeLeadRole) {
    const flEmail = 'financelead@vms.local'
    const existingFL = await prisma.user.findUnique({ where: { email: flEmail } })
    
    if (!existingFL) {
      await prisma.user.create({
        data: {
          email: flEmail,
          password: hashedPassword,
          name: 'Finance Lead',
          role: 'INTERNAL',
          roleId: financeLeadRole.id
        }
      })
      console.log('✅ Finance Lead created')
    } else {
      console.log('⚠️  Finance Lead already exists')
    }
  }

  // Create Vendor User
  const vendorRole = await prisma.role.findUnique({
    where: { name: 'Vendor' }
  })

  if (vendorRole) {
    const vendorEmail = 'vendor@vms.local'
    const existingVendor = await prisma.user.findUnique({ where: { email: vendorEmail } })
    
    if (!existingVendor) {
      await prisma.user.create({
        data: {
          email: vendorEmail,
          password: hashedPassword,
          name: 'Test Vendor',
          role: 'VENDOR',
          roleId: vendorRole.id
        }
      })
      console.log('✅ Vendor user created')
    } else {
      console.log('⚠️  Vendor user already exists')
    }
  }

  console.log('\n📋 Test Users Summary:')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('Account Manager:')
  console.log('  📧 Email: accountmanager@vms.local')
  console.log('  🔑 Password: password123')
  console.log('')
  console.log('Finance Lead:')
  console.log('  📧 Email: financelead@vms.local')
  console.log('  🔑 Password: password123')
  console.log('')
  console.log('Vendor:')
  console.log('  📧 Email: vendor@vms.local')
  console.log('  🔑 Password: password123')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
}

main()
  .catch((e) => {
    console.error('❌ Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
