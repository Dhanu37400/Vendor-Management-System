import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { uploadInvoiceDocument } from '@/lib/integrations/azure/azure-storage'
import { extractInvoiceData } from '@/lib/integrations/azure/azure-ocr'

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('invoiceFile') as File

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    
    const documentUrl = await uploadInvoiceDocument(buffer, file.name, file.type)
    
    const ocrData = await extractInvoiceData(documentUrl)

    return NextResponse.json({
      ...ocrData,
      documentUrl
    })
  } catch (error: any) {
    console.error('OCR extraction error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to extract invoice data' },
      { status: 500 }
    )
  }
}
