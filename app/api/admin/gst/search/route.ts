import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { searchGSTNumber, GSTAPIError } from '@/lib/integrations/gst/gst-api'
import { prisma } from '@/lib/db'
import { logAudit } from '@/lib/audit'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { gstNumber } = body

    if (!gstNumber || typeof gstNumber !== 'string') {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_REQUEST', message: 'GST number is required' } },
        { status: 400 }
      )
    }

    // Check for duplicate GST in vendors table
    const existingVendor = await prisma.vendor.findFirst({
      where: { gstNumber: gstNumber }
    })

    if (existingVendor) {
      return NextResponse.json(
        { 
          success: false, 
          error: { 
            code: 'DUPLICATE_GST', 
            message: 'This GST number is already registered in the system' 
          } 
        },
        { status: 409 }
      )
    }

    // Search GST via API
    const gstDetails = await searchGSTNumber(gstNumber)

    // Log GST search audit
    await logAudit({
      userId: session.user.id,
      action: 'VIEW',
      entityType: 'GST_SEARCH',
      entityId: gstNumber,
      newValues: { gstNumber, legalName: gstDetails.legalName },
      status: 'Success'
    })

    return NextResponse.json({
      success: true,
      data: gstDetails
    })

  } catch (error) {
    if (error instanceof GSTAPIError) {
      return NextResponse.json(
        { success: false, error: { code: error.code, message: error.message } },
        { status: error.code === 'GST_NOT_FOUND' ? 404 : 400 }
      )
    }

    console.error('GST search error:', error)
    return NextResponse.json(
      { success: false, error: { code: 'API_ERROR', message: 'Failed to search GST number' } },
      { status: 500 }
    )
  }
}
