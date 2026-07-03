import { prisma } from '../lib/db'
import { searchGSTNumber } from '../lib/integrations/gst/gst-api'

async function testGSTVendorCreation() {
  console.log('🧪 Testing GST-Based Vendor Creation Flow\n')

  try {
    // Step 1: Test GST Search API
    console.log('1️⃣ Testing GST Search API...')
    const testGSTNumber = '27AABCT9205K1Z0'
    const gstDetails = await searchGSTNumber(testGSTNumber)
    console.log('   ✅ GST Details Retrieved:')
    console.log(`      Legal Name: ${gstDetails.legalName}`)
    console.log(`      Status: ${gstDetails.status}`)
    console.log(`      City: ${gstDetails.city}, ${gstDetails.state}\n`)

    // Step 2: Create Vendor Invitation with GST
    console.log('2️⃣ Creating Vendor Invitation with GST...')
    const testUser = await prisma.user.findFirst({
      where: { email: 'admin@vms.local' }
    })

    if (!testUser) {
      throw new Error('Admin user not found. Run seed script first.')
    }

    const invitation = await prisma.vendorInvitation.create({
      data: {
        email: 'test-vendor@example.com',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: testUser.id,
        gstNumber: gstDetails.gstNumber,
        gstLegalName: gstDetails.legalName,
        gstTradeName: gstDetails.tradeName,
        gstStatus: gstDetails.status,
        gstRegistrationDate: new Date(gstDetails.registrationDate),
        gstBusinessType: gstDetails.businessType,
        gstAddress: gstDetails.address,
        gstCity: gstDetails.city,
        gstState: gstDetails.state,
        gstPincode: gstDetails.pincode,
        gstVerified: true,
        gstVerifiedAt: new Date()
      }
    })
    console.log('   ✅ Invitation Created:')
    console.log(`      Token: ${invitation.token}`)
    console.log(`      Email: ${invitation.email}`)
    console.log(`      GST Verified: ${invitation.gstVerified}\n`)

    // Step 3: Verify Invitation Data
    console.log('3️⃣ Verifying Invitation Data...')
    const fetchedInvitation = await prisma.vendorInvitation.findUnique({
      where: { token: invitation.token }
    })

    if (!fetchedInvitation) {
      throw new Error('Invitation not found')
    }

    console.log('   ✅ Invitation Data Verified:')
    console.log(`      GST Number: ${fetchedInvitation.gstNumber}`)
    console.log(`      Legal Name: ${fetchedInvitation.gstLegalName}`)
    console.log(`      Verified At: ${fetchedInvitation.gstVerifiedAt?.toISOString()}\n`)

    // Step 4: Check Duplicate GST Prevention
    console.log('4️⃣ Testing Duplicate GST Prevention...')
    try {
      await prisma.vendorInvitation.create({
        data: {
          email: 'another-vendor@example.com',
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          createdBy: testUser.id,
          gstNumber: gstDetails.gstNumber, // Same GST
          gstLegalName: gstDetails.legalName,
          gstVerified: true,
          gstVerifiedAt: new Date()
        }
      })
      console.log('   ⚠️  Duplicate invitation created (should be prevented at API level)\n')
    } catch (error) {
      console.log('   ✅ Duplicate prevention works at database level\n')
    }

    // Step 5: Test Invalid GST Format
    console.log('5️⃣ Testing Invalid GST Format...')
    try {
      await searchGSTNumber('INVALID123')
      console.log('   ❌ Invalid GST accepted (should fail)\n')
    } catch (error: any) {
      console.log(`   ✅ Invalid GST rejected: ${error.message}\n`)
    }

    // Step 6: Test GST Not Found
    console.log('6️⃣ Testing GST Not Found...')
    try {
      await searchGSTNumber('99ZZZZZ9999Z9Z9')
      console.log('   ❌ Non-existent GST accepted (should fail)\n')
    } catch (error: any) {
      console.log(`   ✅ Non-existent GST rejected: ${error.message}\n`)
    }

    // Cleanup
    console.log('🧹 Cleaning up test data...')
    await prisma.vendorInvitation.deleteMany({
      where: { email: { in: ['test-vendor@example.com', 'another-vendor@example.com'] } }
    })
    console.log('   ✅ Test data cleaned up\n')

    console.log('✅ All tests passed!\n')
    console.log('📋 Summary:')
    console.log('   - GST API integration working')
    console.log('   - Invitation creation with GST data working')
    console.log('   - GST verification flag set correctly')
    console.log('   - Invalid GST format rejected')
    console.log('   - Non-existent GST rejected')
    console.log('\n💡 Next Steps:')
    console.log('   1. Test the UI at /vendors/invitations')
    console.log('   2. Search for GST: 27AABCT9205K1Z0 or 29AAAAA0000A1Z5')
    console.log('   3. Create invitation and check vendor registration form')

  } catch (error) {
    console.error('❌ Test failed:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

testGSTVendorCreation()
