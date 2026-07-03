import { NextRequest, NextResponse } from 'next/server'
import { listEmployees } from '@/lib/integrations/masterall/employee-api'

export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get('search')?.trim() || undefined
    const result = await listEmployees({ employeeName: search })
    return NextResponse.json({
      data: result.data,
      totalRecord: result.totalRecord,
    })
  } catch (error) {
    console.error('Failed to fetch employees:', error)
    return NextResponse.json({ error: 'Failed to fetch employees' }, { status: 500 })
  }
}
