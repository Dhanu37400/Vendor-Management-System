const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function completeMigration() {
  console.log('🔄 Completing PAN Entity migration...\n')
  
  try {
    // Check if pan_entity_id column exists
    const result = await prisma.$queryRaw`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'vendors' AND column_name = 'pan_entity_id'
    `
    
    if (result.length > 0) {
      console.log('✅ Migration already completed - pan_entity_id column exists')
      await prisma.$disconnect()
      return
    }
    
    console.log('Adding pan_entity_id column to vendors...')
    await prisma.$executeRawUnsafe('ALTER TABLE "vendors" ADD COLUMN "pan_entity_id" TEXT')
    console.log('✅ Column added\n')
    
    console.log('Linking vendors to PAN entities...')
    await prisma.$executeRawUnsafe(`
      UPDATE "vendors" v
      SET "pan_entity_id" = pe."id"
      FROM "pan_entities" pe
      WHERE v."pan_number" = pe."pan_number"
    `)
    console.log('✅ Vendors linked\n')
    
    console.log('Making pan_entity_id NOT NULL...')
    await prisma.$executeRawUnsafe('ALTER TABLE "vendors" ALTER COLUMN "pan_entity_id" SET NOT NULL')
    console.log('✅ Constraint added\n')
    
    console.log('Adding foreign key...')
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "vendors" 
      ADD CONSTRAINT "vendors_pan_entity_id_fkey" 
      FOREIGN KEY ("pan_entity_id") 
      REFERENCES "pan_entities"("id") 
      ON DELETE RESTRICT ON UPDATE CASCADE
    `)
    console.log('✅ Foreign key added\n')
    
    console.log('Creating index...')
    await prisma.$executeRawUnsafe('CREATE INDEX "vendors_pan_entity_id_idx" ON "vendors"("pan_entity_id")')
    console.log('✅ Index created\n')
    
    console.log('✅ Migration completed successfully!')
  } catch (error) {
    if (error.message.includes('already exists')) {
      console.log('✅ Migration already completed')
    } else {
      console.error('❌ Migration failed:', error.message)
      throw error
    }
  } finally {
    await prisma.$disconnect()
  }
}

completeMigration()
