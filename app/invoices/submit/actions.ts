'use server'

import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth/auth'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { invoiceSubmissionSchema } from '@/lib/validations/invoice'
import { redirect } from 'next/navigation'
import { Decimal } from '@prisma/client/runtime/library'
import { uploadInvoiceDocument } from '@/lib/integrations/azure/azure-storage'
import { extractInvoiceData } from '@/lib/integrations/azure/azure-ocr'

export async function submitInvoiceWithOCR(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error('Unauthorized')
  }

  // Check if user is a vendor and validate they can only submit for their vendor
  const userVendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true }
  })

  const vendorId = formData.get('vendorId') as string
  
  // If user is a vendor, ensure they're submitting for their own vendor
  if (userVendor && vendorId !== userVendor.id) {
    throw new Error('Vendors can only submit invoices for their own business')
  }

  const rawData = {
    vendorId,
    invoiceNumber: formData.get('invoiceNumber') as string,
    invoiceDate: formData.get('invoiceDate') as string,
    invoiceAmount: formData.get('invoiceAmount') as string,
    sgstAmount: formData.get('sgstAmount') as string || '0',
    cgstAmount: formData.get('cgstAmount') as string || '0',
    igstAmount: formData.get('igstAmount') as string || '0',
    description: formData.get('description') as string || undefined
  }

  const validated = invoiceSubmissionSchema.safeParse(rawData)
  if (!validated.success) {
    throw new Error('Validation failed: ' + JSON.stringify(validated.error.flatten().fieldErrors))
  }

  const totalAmount = validated.data.invoiceAmount + 
    (validated.data.sgstAmount || 0) + 
    (validated.data.cgstAmount || 0) + 
    (validated.data.igstAmount || 0)

  const documentUrl = formData.get('documentUrl') as string || null
  const ocrData = formData.get('ocrData') as string || null
  const ocrConfidence = formData.get('ocrConfidence') as string || null

  const invoice = await prisma.invoice.create({
    data: {
      vendorId: validated.data.vendorId,
      invoiceNumber: validated.data.invoiceNumber,
      invoiceDate: validated.data.invoiceDate,
      invoiceAmount: new Decimal(validated.data.invoiceAmount),
      sgstAmount: validated.data.sgstAmount ? new Decimal(validated.data.sgstAmount) : null,
      cgstAmount: validated.data.cgstAmount ? new Decimal(validated.data.cgstAmount) : null,
      igstAmount: validated.data.igstAmount ? new Decimal(validated.data.igstAmount) : null,
      totalAmount: new Decimal(totalAmount),
      description: validated.data.description,
      documentUrl,
      ocrData: ocrData ? JSON.parse(ocrData) : null,
      ocrConfidence: ocrConfidence ? new Decimal(ocrConfidence) : null,
      ocrProcessedAt: ocrData ? new Date() : null,
      status: 'Submitted',
      workflowStatus: 'PENDING',
      submittedBy: session.user.id
    }
  })

  try {
    await initiateWorkflow({
      entityType: 'INVOICE',
      entityId: invoice.id,
      createdBy: session.user.id
    })
  } catch (error) {
    console.error('Failed to initiate workflow:', error)
  }

  redirect('/invoices')
}
