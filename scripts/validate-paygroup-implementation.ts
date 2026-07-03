import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function validatePaygroupImplementation() {
  console.log('🧪 Validating Paygroup Details Implementation...\n')

  try {
    // 1. Check database schema
    console.log('1️⃣ Checking database schema...')
    const profileColumns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'vendor_profiles'
      AND column_name IN ('paygroup', 'nature_of_experience', 'e_invoice')
      ORDER BY column_name;
    `

    console.log('   Database columns:', profileColumns)

    const expectedColumns = ['e_invoice', 'nature_of_experience', 'paygroup']
    const actualColumns = (profileColumns as any[]).map((c: any) => c.column_name)

    const missingColumns = expectedColumns.filter(col => !actualColumns.includes(col))
    if (missingColumns.length > 0) {
      console.log('   ❌ Missing columns:', missingColumns)
      return false
    }
    console.log('   ✅ All 3 columns exist in vendor_profiles table\n')

    // 2. Check Vendor.natureOfBusiness column
    console.log('2️⃣ Checking Vendor.natureOfBusiness column...')
    const vendorColumns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'vendors'
      AND column_name = 'nature_of_business';
    `
    
    if ((vendorColumns as any[]).length === 0) {
      console.log('   ❌ nature_of_business column missing from vendors table')
      return false
    }
    console.log('   ✅ nature_of_business column exists in vendors table\n')

    // 3. Test data insertion
    console.log('3️⃣ Testing data insertion...')

    // Find or create test PAN entity
    const testPanNumber = 'AAAAA9999A'
    let panEntity = await prisma.panEntity.findUnique({
      where: { panNumber: testPanNumber }
    })
    
    if (!panEntity) {
      panEntity = await prisma.panEntity.create({
        data: {
          panNumber: testPanNumber,
          panHolderName: 'Test Paygroup Vendor'
        }
      })
    }

    const adminUser = await prisma.user.findFirst({ where: { role: 'ADMIN' } })
    if (!adminUser) {
      throw new Error('Admin user required to run this validation script')
    }

    // Create test vendor with paygroup details
    const testVendor = await prisma.vendor.create({
      data: {
        initiatorId: adminUser.id,
        panEntityId: panEntity.id,
        businessName: 'Test Paygroup Vendor Ltd',
        natureOfBusiness: 'Software Development',
        panNumber: testPanNumber,
        panHolderName: 'Test Paygroup Vendor',
        status: 'Pending',
        profile: {
          create: {
            paymentFrequency: 'Recurring',
            paygroup: 'NEFT',
            natureOfExperience: '10 years in enterprise software',
            eInvoice: true,
          }
        }
      },
      include: {
        profile: true
      }
    })

    console.log('   ✅ Test vendor created:', {
      vendorId: testVendor.id,
      natureOfBusiness: testVendor.natureOfBusiness,
      paygroup: testVendor.profile?.paygroup,
      natureOfExperience: testVendor.profile?.natureOfExperience,
      eInvoice: testVendor.profile?.eInvoice,
    })

    // 4. Verify data retrieval
    console.log('\n4️⃣ Verifying data retrieval...')
    const retrievedVendor = await prisma.vendor.findUnique({
      where: { id: testVendor.id },
      include: { profile: true }
    })

    if (!retrievedVendor?.profile) {
      console.log('   ❌ Failed to retrieve vendor profile')
      return false
    }

    const validations = [
      { field: 'natureOfBusiness', expected: 'Software Development', actual: retrievedVendor.natureOfBusiness },
      { field: 'paygroup', expected: 'NEFT', actual: retrievedVendor.profile.paygroup },
      { field: 'natureOfExperience', expected: '10 years in enterprise software', actual: retrievedVendor.profile.natureOfExperience },
      { field: 'eInvoice', expected: true, actual: retrievedVendor.profile.eInvoice },
    ]

    let allValid = true
    for (const validation of validations) {
      if (validation.actual?.toString() === validation.expected?.toString()) {
        console.log(`   ✅ ${validation.field}: ${validation.actual}`)
      } else {
        console.log(`   ❌ ${validation.field}: expected ${validation.expected}, got ${validation.actual}`)
        allValid = false
      }
    }

    // 5. Cleanup
    console.log('\n5️⃣ Cleaning up test data...')
    await prisma.vendor.delete({ where: { id: testVendor.id } })
    console.log('   ✅ Test vendor deleted\n')

    if (allValid) {
      console.log('✅ All validations passed!')
      console.log('\n📋 Summary:')
      console.log('   • Database schema has paygroup, nature_of_experience, e_invoice columns')
      console.log('   • Vendor.natureOfBusiness column exists')
      console.log('   • Data insertion works correctly')
      console.log('   • Data retrieval works correctly')
      return true
    } else {
      console.log('❌ Some validations failed')
      return false
    }

  } catch (error) {
    console.error('❌ Validation failed:', error)
    return false
  } finally {
    await prisma.$disconnect()
  }
}

validatePaygroupImplementation()
  .then(success => {
    process.exit(success ? 0 : 1)
  })
  .catch(error => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
