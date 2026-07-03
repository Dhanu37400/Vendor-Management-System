import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const banks = await prisma.bankMaster.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
      }
    })
    
    return NextResponse.json(banks)
  } catch (error) {
    console.error('Failed to fetch banks:', error)
    return NextResponse.json({ error: 'Failed to fetch banks' }, { status: 500 })
  }
}
