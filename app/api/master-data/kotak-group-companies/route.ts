import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const companies = await prisma.kotakGroupCompany.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, companyId: true, name: true, flag: true },
    })
    return NextResponse.json(companies)
  } catch (error) {
    console.error('Failed to fetch Kotak group companies:', error)
    return NextResponse.json({ error: 'Failed to fetch Kotak group companies' }, { status: 500 })
  }
}
