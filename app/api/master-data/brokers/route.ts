import { NextRequest, NextResponse } from 'next/server'
import { listBrokers } from '@/lib/integrations/masterall/broker-api'

const MAX_PAGE_SIZE = 50

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const pageParam = Number(url.searchParams.get('page'))
    const pageSizeParam = Number(url.searchParams.get('pageSize'))
    const search = url.searchParams.get('search') || undefined

    const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1
    const pageSize = Number.isFinite(pageSizeParam) && pageSizeParam > 0
      ? Math.min(Math.floor(pageSizeParam), MAX_PAGE_SIZE)
      : 50

    const result = await listBrokers({
      pageNumber: page,
      pageListCount: pageSize,
      brokerName: search,
    })

    return NextResponse.json({
      data: result.data,
      page: result.pageNumber,
      pageSize,
      totalPage: result.totalPage,
      totalRecord: result.totalRecord,
    })
  } catch (error) {
    console.error('Failed to fetch brokers:', error)
    return NextResponse.json({ error: 'Failed to fetch brokers' }, { status: 500 })
  }
}
