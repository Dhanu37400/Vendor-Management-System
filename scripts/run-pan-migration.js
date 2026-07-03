const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

async function runMigration() {
  console.log('🔄 Running PAN Entity migration...\n')
  
  try {
    const migrationSQL = fs.readFileSync(
      path.join(__dirname, '../prisma/migrations/20250103000001_add_pan_entity/migration.sql'),
      'utf8'
    )
    
    // Split by semicolon and execute each statement
    const statements = migrationSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0)
    
    for (const statement of statements) {
      console.log('Executing:', statement.substring(0, 100) + '...')
      await prisma.$executeRawUnsafe(statement)
      console.log('✅ Success\n')
    }
    
    console.log('✅ Migration completed successfully!')
  } catch (error) {
    console.error('❌ Migration failed:', error.message)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

runMigration()
