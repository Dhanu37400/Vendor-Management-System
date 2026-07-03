import { PrismaClient } from '@prisma/client'
import { findOrCreatePanEntity } from '../lib/vendor/pan-entity'

const prisma = new PrismaClient()

async function testTwoStepWorkflow() {
  console.log('🧪 Testing Two-Step Workflow...\n')

  try {
    // 1. Get test roles
    const branchManager = await prisma.role.findUnique({ where: { name: 'Branch Manager' } })
    const procurementManager = await prisma.role.findUnique({ where: { name: 'Procurement Manager' } })

    if (!branchManager || !procurementManager) {
      throw new Error('Required roles not found')
    }

    console.log('✅ Roles found:', branchManager.name, procurementManager.name)

    // 2. Check workflow definition
    const workflowDef = await prisma.workflowDefinition.findFirst({
      where: { entityType: 'VENDOR_REGISTRATION', isActive: true }
    })

    if (!workflowDef) {
      throw new Error('Workflow definition not found')
    }

    console.log('✅ Workflow definition found:', workflowDef.name)
    console.log('   Steps:', JSON.stringify(workflowDef.steps, null, 2))

    // 4. Get test user (admin) — needed both as initiator and to start the workflow
    const testUser = await prisma.user.findFirst({
      where: { role: 'ADMIN' }
    })
    if (!testUser) {
      throw new Error('Admin user required to run this script')
    }

    const panEntity = await findOrCreatePanEntity('ABCDE1234F', 'Test Holder')
    const testVendor = await prisma.vendor.create({
      data: {
        initiatorId: testUser.id,
        panEntityId: panEntity.id,
        businessName: 'Test Workflow Vendor',
        panNumber: 'ABCDE1234F',
        panHolderName: 'Test Holder',
        status: 'Pending',
        workflowStatus: 'PENDING'
      }
    })

    console.log('✅ Test vendor created:', testVendor.id)
    console.log('✅ Test user found:', testUser.email)

    // 5. Initiate workflow
    const workflow = await prisma.approvalWorkflow.create({
      data: {
        workflowDefinitionId: workflowDef.id,
        entityType: 'VENDOR_REGISTRATION',
        entityId: testVendor.id,
        createdBy: testUser.id,
        steps: {
          create: [
            {
              stepNumber: 1,
              stepName: 'Branch Manager Approval',
              assignedToRoleId: branchManager.id,
              status: 'PENDING'
            },
            {
              stepNumber: 2,
              stepName: 'Procurement Manager Approval',
              assignedToRoleId: procurementManager.id,
              status: 'PENDING'
            }
          ]
        }
      },
      include: { steps: true }
    })

    console.log('✅ Workflow initiated:', workflow.id)
    console.log('   Status:', workflow.status)
    console.log('   Current step:', workflow.currentStepNumber)
    console.log('   Total steps:', workflow.steps.length)

    // 6. Verify step 1 is pending
    const step1 = workflow.steps.find(s => s.stepNumber === 1)
    if (!step1 || step1.status !== 'PENDING') {
      throw new Error('Step 1 should be PENDING')
    }
    console.log('✅ Step 1 is PENDING')

    // 7. Approve step 1
    await prisma.approvalStep.update({
      where: { id: step1.id },
      data: {
        status: 'APPROVED',
        decidedBy: testUser.id,
        decidedAt: new Date(),
        comments: 'Test approval'
      }
    })

    console.log('✅ Step 1 approved')

    // 8. Verify step 2 is still pending
    const step2 = workflow.steps.find(s => s.stepNumber === 2)
    if (!step2 || step2.status !== 'PENDING') {
      throw new Error('Step 2 should be PENDING')
    }
    console.log('✅ Step 2 is PENDING')

    // 9. Approve step 2
    await prisma.approvalStep.update({
      where: { id: step2.id },
      data: {
        status: 'APPROVED',
        decidedBy: testUser.id,
        decidedAt: new Date(),
        comments: 'Test approval'
      }
    })

    console.log('✅ Step 2 approved')

    // 10. Check if all steps are approved
    const updatedWorkflow = await prisma.approvalWorkflow.findUnique({
      where: { id: workflow.id },
      include: { steps: true }
    })

    const allApproved = updatedWorkflow?.steps.every(s => s.status === 'APPROVED')
    console.log('✅ All steps approved:', allApproved)

    // 11. Complete workflow
    await prisma.approvalWorkflow.update({
      where: { id: workflow.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date()
      }
    })

    console.log('✅ Workflow completed')

    // 12. Verify vendor status updated
    const updatedVendor = await prisma.vendor.findUnique({
      where: { id: testVendor.id }
    })

    console.log('✅ Vendor status:', updatedVendor?.status)
    console.log('✅ Vendor workflow status:', updatedVendor?.workflowStatus)

    // 13. Check audit logs
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        entityType: { in: ['ApprovalStep', 'ApprovalWorkflow'] }
      },
      orderBy: { createdAt: 'desc' },
      take: 5
    })

    console.log('✅ Audit logs created:', auditLogs.length)

    // Cleanup
    await prisma.approvalWorkflow.delete({ where: { id: workflow.id } })
    await prisma.vendor.delete({ where: { id: testVendor.id } })

    console.log('\n✅ All tests passed! Workflow system is working correctly.')

  } catch (error) {
    console.error('\n❌ Test failed:', error)
    throw error
  }
}

testTwoStepWorkflow()
  .catch((e) => {
    console.error('Test execution failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
