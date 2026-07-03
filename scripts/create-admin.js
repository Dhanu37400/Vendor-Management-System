const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function createAdmin() {
  const email = process.argv[2]
  const password = process.argv[3]
  const name = process.argv[4] || 'Admin User'

  if (!email || !password) {
    console.error('❌ Usage: npm run create-admin <email> <password> [name]')
    console.error('   Example: npm run create-admin admin@company.com SecurePass123 "John Admin"')
    process.exit(1)
  }

  const existingUser = await prisma.user.findUnique({ where: { email } })
  if (existingUser) {
    console.error(`❌ User with email ${email} already exists`)
    process.exit(1)
  }

  const adminRole = await prisma.role.findUnique({ where: { name: 'Admin' } })
  if (!adminRole) {
    console.error('❌ Admin role not found. Run: npx prisma db seed')
    process.exit(1)
  }

  const hashedPassword = await bcrypt.hash(password, 10)

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      role: 'ADMIN',
      roleId: adminRole.id,
      emailVerified: new Date(),
    },
  })

  console.log('✅ Admin user created successfully!')
  console.log(`   Email: ${user.email}`)
  console.log(`   Name: ${user.name}`)
  console.log(`   Role: ${user.role}`)
  console.log(`\n🔐 Login at: http://localhost:3000/login`)
}

createAdmin()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
