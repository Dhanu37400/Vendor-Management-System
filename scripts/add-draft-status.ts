import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function addDraftStatus() {
  console.log('🔧 Adding Draft status to vendor_statuses...')

  try {
    // Check if Draft status already exists
    const existingStatus = await prisma.vendorStatus.findUnique({
      where: { name: 'Draft' }
    })

    if (existingStatus) {
      console.log('✅ Draft status already exists')
      return
    }

    // Create Draft status
    const draftStatus = await prisma.vendorStatus.create({
      data: {
        name: 'Draft',
        description: 'Vendor registration completed, pending employee review',
        displayOrder: 0,
        isActive: true
      }
    })

    console.log('✅ Draft status created successfully!')
    console.log(`   ID: ${draftStatus.id}`)
    console.log(`   Name: ${draftStatus.name}`)
    console.log(`   Description: ${draftStatus.description}`)

    // Update display order for other statuses
    console.log('\n🔧 Updating display order for other statuses...')
    
    await prisma.vendorStatus.updateMany({
      where: { name: 'Pending' },
      data: { displayOrder: 1 }
    })

    await prisma.vendorStatus.updateMany({
      where: { name: 'Active' },
      data: { displayOrder: 2 }
    })

    await prisma.vendorStatus.updateMany({
      where: { name: 'Inactive' },
      data: { displayOrder: 3 }
    })

    await prisma.vendorStatus.updateMany({
      where: { name: 'Suspended' },
      data: { displayOrder: 4 }
    })

    await prisma.vendorStatus.updateMany({
      where: { name: 'Blacklisted' },
      data: { displayOrder: 5 }
    })

    console.log('✅ Display order updated for all statuses')

    // Display all statuses
    console.log('\n📋 Current Vendor Statuses:')
    const allStatuses = await prisma.vendorStatus.findMany({
      orderBy: { displayOrder: 'asc' }
    })

    allStatuses.forEach(status => {
      console.log(`   ${status.displayOrder}. ${status.name} - ${status.description}`)
    })

  } catch (error) {
    console.error('❌ Error adding Draft status:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

addDraftStatus()
  .then(() => {
    console.log('\n✅ Script completed successfully!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ Script failed:', error)
    process.exit(1)
  })
