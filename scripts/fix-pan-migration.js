const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function fixMigration() {
  console.log('🔄 Fixing PAN Entity migration...\n')
  
  try {
    // Get vendors without pan_entity_id
    const vendorsWithoutPan = await prisma.$queryRaw`
      SELECT id, pan_number, pan_holder_name 
      FROM vendors 
      WHERE pan_entity_id IS NULL
    `
    
    console.log(`Found ${vendorsWithoutPan.length} vendors without PAN entity\n`)
    
    for (const vendor of vendorsWithoutPan) {
      console.log(`Processing vendor: ${vendor.pan_number}`)
      
      // Check if PAN entity exists
      let panEntity = await prisma.$queryRaw`
        SELECT id FROM pan_entities WHERE pan_number = ${vendor.pan_number}
      `
      
      if (panEntity.length === 0) {
        // Create PAN entity
        const fourthChar = vendor.pan_number.charAt(3)
        const typeMap = {
          'P': 'Individual',
          'C': 'Company',
          'H': 'HUF',
          'F': 'Firm',
          'A': 'AOP',
          'T': 'Trust',
          'B': 'BOI',
          'L': 'Local Authority',
          'J': 'Artificial Juridical Person',
          'G': 'Government'
        }
        const entityType = typeMap[fourthChar] || 'Unknown'
        
        await prisma.$executeRawUnsafe(`
          INSERT INTO pan_entities (id, pan_number, pan_holder_name, entity_type, created_at, updated_at)
          VALUES (gen_random_uuid(), '${vendor.pan_number}', '${vendor.pan_holder_name.replace(/'/g, "''")}', '${entityType}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `)
        console.log(`  ✅ Created PAN entity for ${vendor.pan_number}`)
        
        panEntity = await prisma.$queryRaw`
          SELECT id FROM pan_entities WHERE pan_number = ${vendor.pan_number}
        `
      }
      
      // Link vendor to PAN entity
      await prisma.$executeRawUnsafe(`
        UPDATE vendors 
        SET pan_entity_id = '${panEntity[0].id}' 
        WHERE id = '${vendor.id}'
      `)
      console.log(`  ✅ Linked vendor to PAN entity\n`)
    }
    
    console.log('Making pan_entity_id NOT NULL...')
    await prisma.$executeRawUnsafe('ALTER TABLE "vendors" ALTER COLUMN "pan_entity_id" SET NOT NULL')
    console.log('✅ Constraint added\n')
    
    console.log('Adding foreign key...')
    try {
      await prisma.$executeRawUnsafe(`
        ALTER TABLE "vendors" 
        ADD CONSTRAINT "vendors_pan_entity_id_fkey" 
        FOREIGN KEY ("pan_entity_id") 
        REFERENCES "pan_entities"("id") 
        ON DELETE RESTRICT ON UPDATE CASCADE
      `)
      console.log('✅ Foreign key added\n')
    } catch (e) {
      if (e.message.includes('already exists')) {
        console.log('✅ Foreign key already exists\n')
      } else {
        throw e
      }
    }
    
    console.log('Creating index...')
    try {
      await prisma.$executeRawUnsafe('CREATE INDEX "vendors_pan_entity_id_idx" ON "vendors"("pan_entity_id")')
      console.log('✅ Index created\n')
    } catch (e) {
      if (e.message.includes('already exists')) {
        console.log('✅ Index already exists\n')
      } else {
        throw e
      }
    }
    
    console.log('✅ Migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error.message)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

fixMigration()
