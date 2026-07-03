import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { findOrCreatePanEntity } from '../lib/vendor/pan-entity'

const prisma = new PrismaClient()

async function test() {
  console.log('🧪 Testing Vendor-User Association...\n')
  
  try {
    // Cleanup any existing test data
    const existingUser = await prisma.user.findUnique({ where: { email: 'testvendor@example.com' } })
    if (existingUser) {
      const existingVendor = await prisma.vendor.findUnique({ where: { userId: existingUser.id } })
      if (existingVendor) {
        await prisma.vendor.delete({ where: { id: existingVendor.id } })
      }
      await prisma.user.delete({ where: { id: existingUser.id } })
      console.log('🧹 Cleaned up existing test data\n')
    }
    
    // 1. Create test vendor with user
    console.log('1️⃣ Creating test vendor with user account...')
    const vendorRole = await prisma.role.findFirst({ where: { name: 'Vendor' } })
    
    if (!vendorRole) {
      throw new Error('Vendor role not found. Please run seed first.')
    }
    
    const hashedPassword = await bcrypt.hash('TestPass123', 10)
    
    const user = await prisma.user.create({
      data: {
        email: 'testvendor@example.com',
        password: hashedPassword,
        name: 'Test Vendor Company',
        role: 'VENDOR',
        roleId: vendorRole.id,
        emailVerified: new Date(),
        isActive: false,
      }
    })
    
    console.log('   ✅ User created:', user.email)
    console.log('   ✅ User status:', user.isActive ? 'Active' : 'Inactive')
    
    const panEntity = await findOrCreatePanEntity('ABCDE1234F', 'Test Owner')
    
    const vendor = await prisma.vendor.create({
      data: {
        userId: user.id,
        initiatorId: user.id,
        panEntityId: panEntity.id,
        businessName: 'Test Vendor Company',
        panNumber: 'ABCDE1234F',
        panHolderName: 'Test Owner',
      }
    })
    
    console.log('   ✅ Vendor created with user association:', vendor.id)
    
    // 2. Verify 1:1 relationship
    console.log('\n2️⃣ Verifying 1:1 relationship...')
    const fetchedVendor = await prisma.vendor.findUnique({
      where: { id: vendor.id },
      include: { user: true }
    })
    
    if (fetchedVendor?.user?.id === user.id) {
      console.log('   ✅ 1:1 relationship verified')
      console.log('   Vendor:', fetchedVendor.businessName)
      console.log('   User:', fetchedVendor.user.email)
    } else {
      throw new Error('❌ Relationship not working')
    }
    
    // 3. Test uniqueness constraint
    console.log('\n3️⃣ Testing uniqueness constraint...')
    try {
      const panEntity2 = await findOrCreatePanEntity('FGHIJ5678K', 'Another Owner')
      await prisma.vendor.create({
        data: {
          userId: user.id,
          initiatorId: user.id,
          panEntityId: panEntity2.id,
          businessName: 'Another Vendor',
          panNumber: 'FGHIJ5678K',
          panHolderName: 'Another Owner',
        }
      })
      throw new Error('❌ Uniqueness constraint not working - duplicate userId allowed')
    } catch (error: any) {
      if (error.message.includes('Unique constraint')) {
        console.log('   ✅ Uniqueness constraint working - duplicate userId rejected')
      } else {
        throw error
      }
    }
    
    // 4. Test email uniqueness
    console.log('\n4️⃣ Testing email uniqueness...')
    try {
      await prisma.user.create({
        data: {
          email: 'testvendor@example.com',
          password: hashedPassword,
          name: 'Duplicate User',
          role: 'VENDOR',
          roleId: vendorRole.id,
        }
      })
      throw new Error('❌ Email uniqueness not working')
    } catch (error: any) {
      if (error.message.includes('Unique constraint')) {
        console.log('   ✅ Email uniqueness working - duplicate email rejected')
      } else {
        throw error
      }
    }
    
    // Cleanup
    console.log('\n5️⃣ Cleaning up test data...')
    await prisma.vendor.delete({ where: { id: vendor.id } })
    await prisma.user.delete({ where: { id: user.id } })
    console.log('   ✅ Test data cleaned up')
    
    console.log('\n✅ All tests passed!')
    console.log('\n📋 Summary:')
    console.log('   - User account creation: ✅')
    console.log('   - Vendor-user association: ✅')
    console.log('   - 1:1 relationship: ✅')
    console.log('   - Uniqueness constraints: ✅')
    console.log('   - Email validation: ✅')
    
  } catch (error) {
    console.error('\n❌ Test failed:', error)
    throw error
  }
}

test()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
