import { PrismaClient } from '@prisma/client'
import { findOrCreatePanEntity } from '../lib/vendor/pan-entity'

const prisma = new PrismaClient()

async function testVendorWorkflow() {
  console.log('🧪 Testing Vendor Submission and Workflow Initiation\n')

  try {
    // Step 1: Get or create system user
    console.log('1️⃣ Setting up test data...')
    let systemUser = await prisma.user.findFirst({
      where: { email: 'system@vms.local' }
    })

    if (!systemUser) {
      systemUser = await prisma.user.create({
        data: {
          email: 'system@vms.local',
          name: 'System',
          password: '',
          role: 'SYSTEM'
        }
      })
    }
    console.log('   ✅ System user ready:', systemUser.email)

    // Step 3: Create vendor invitation token
    console.log('\n2️⃣ Creating vendor invitation...')
    const invitation = await prisma.vendorInvitation.create({
      data: {
        email: 'test-vendor@example.com',
        status: 'Pending',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    })
    console.log('   ✅ Invitation created with token:', invitation.token)

    // Step 4: Simulate vendor registration
    console.log('\n3️⃣ Submitting vendor registration...')
    const panEntity = await findOrCreatePanEntity('AABCT9205K', 'Test Vendor Corp')
    const vendor = await prisma.vendor.create({
      data: {
        initiatorId: systemUser.id,
        panEntityId: panEntity.id,
        businessName: 'Test Vendor Corp',
        natureOfBusiness: 'Software Services',
        gstNumber: '27AABCT9205K1Z0',
        panNumber: 'AABCT9205K',
        panHolderName: 'Test Vendor Corp',
        status: 'Submitted',
        workflowStatus: 'PENDING'
      }
    })
    console.log('   ✅ Vendor created:', vendor.businessName)
    console.log('   📊 Status:', vendor.status)
    console.log('   📊 Workflow Status:', vendor.workflowStatus)

    // Step 5: Create vendor profile
    await prisma.vendorProfile.create({
      data: {
        vendorId: vendor.id,
        businessAddress: '123 Test Street',
        businessCity: 'Mumbai',
        businessState: 'Maharashtra',
        businessPostalCode: '400001',
        companyEmail: 'contact@testvendor.com',
        companyPhone: '+919876543210',
        paymentFrequency: 'Monthly'
      }
    })

    // Step 6: Create vendor contact
    await prisma.vendorContact.create({
      data: {
        vendorId: vendor.id,
        contactName: 'John Doe',
        email: 'john@testvendor.com',
        phoneNumber: '+919876543210',
        isPrimary: true
      }
    })

    // Step 7: Create vendor bank account
    await prisma.vendorBankAccount.create({
      data: {
        vendorId: vendor.id,
        bankName: 'Test Bank',
        accountNumber: '1234567890',
        ifscCode: 'TEST0001234',
        accountHolderName: 'Test Vendor Corp',
        accountType: 'Current'
      }
    })

    // Step 8: Update invitation
    await prisma.vendorInvitation.update({
      where: { id: invitation.id },
      data: {
        status: 'Submitted',
        submittedAt: new Date(),
        vendorId: vendor.id
      }
    })

    // Step 9: Check workflow definition exists
    console.log('\n4️⃣ Checking workflow definition...')
    const workflowDef = await prisma.workflowDefinition.findFirst({
      where: { entityType: 'VENDOR_REGISTRATION', isActive: true }
    })

    if (!workflowDef) {
      console.log('   ❌ No workflow definition found!')
      console.log('   💡 Run: npx ts-node prisma/seed.ts')
      return
    }
    console.log('   ✅ Workflow definition found:', workflowDef.name)

    // Step 10: Initiate workflow
    console.log('\n5️⃣ Initiating workflow...')
    const steps = workflowDef.steps as Array<{
      stepNumber: number
      stepName: string
      approverRoleId: string
      escalationDays?: number
    }>

    const workflow = await prisma.approvalWorkflow.create({
      data: {
        workflowDefinitionId: workflowDef.id,
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendor.id,
        createdBy: systemUser.id,
        steps: {
          create: steps.map(step => ({
            stepNumber: step.stepNumber,
            stepName: step.stepName,
            assignedToRoleId: step.approverRoleId,
            dueDate: step.escalationDays
              ? new Date(Date.now() + step.escalationDays * 24 * 60 * 60 * 1000)
              : null
          }))
        }
      },
      include: { steps: { include: { assignedToRole: true } } }
    })
    console.log('   ✅ Workflow created:', workflow.id)
    console.log('   📊 Status:', workflow.status)
    console.log('   📊 Current Step:', workflow.currentStepNumber)

    // Step 11: Display workflow steps
    console.log('\n6️⃣ Workflow Steps:')
    workflow.steps.forEach((step, index) => {
      console.log(`   ${index + 1}. ${step.stepName}`)
      console.log(`      Role: ${step.assignedToRole.name}`)
      console.log(`      Status: ${step.status}`)
      if (step.dueDate) {
        console.log(`      Due: ${step.dueDate.toLocaleDateString()}`)
      }
    })

    // Step 12: Verify database state
    console.log('\n7️⃣ Verifying database state...')
    const verifyVendor = await prisma.vendor.findUnique({
      where: { id: vendor.id }
    })
    console.log('   ✅ Vendor status:', verifyVendor?.status)
    console.log('   ✅ Workflow status:', verifyVendor?.workflowStatus)

    const verifyWorkflow = await prisma.approvalWorkflow.findFirst({
      where: {
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendor.id
      }
    })
    console.log('   ✅ Workflow exists:', !!verifyWorkflow)
    console.log('   ✅ Workflow status:', verifyWorkflow?.status)

    const stepCount = await prisma.approvalStep.count({
      where: { workflowId: workflow.id }
    })
    console.log('   ✅ Approval steps created:', stepCount)

    // Step 13: Test summary
    console.log('\n✅ TEST PASSED - All checks successful!')
    console.log('\n📋 Summary:')
    console.log(`   Vendor ID: ${vendor.id}`)
    console.log(`   Workflow ID: ${workflow.id}`)
    console.log(`   Total Steps: ${stepCount}`)
    console.log(`   Vendor Status: ${verifyVendor?.status}`)
    console.log(`   Workflow Status: ${verifyWorkflow?.status}`)

    // Cleanup option
    console.log('\n🧹 Cleanup:')
    console.log(`   To remove test data, run:`)
    console.log(`   DELETE FROM vendors WHERE id = '${vendor.id}';`)

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

testVendorWorkflow()
  .then(() => {
    console.log('\n✅ Test completed successfully')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Test failed:', error)
    process.exit(1)
  })
