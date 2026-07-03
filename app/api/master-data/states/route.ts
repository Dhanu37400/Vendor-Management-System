import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const states = await prisma.state.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
      }
    })
    
    return NextResponse.json(states)
  } catch (error) {
    console.error('Failed to fetch states:', error)
    return NextResponse.json({ error: 'Failed to fetch states' }, { status: 500 })
  }
}
