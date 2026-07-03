import { DocumentAnalysisClient, AzureKeyCredential } from "@azure/ai-form-recognizer"

const endpoint = process.env.AZURE_FORM_RECOGNIZER_ENDPOINT!
const apiKey = process.env.AZURE_FORM_RECOGNIZER_KEY!

export interface InvoiceOCRData {
  invoiceNumber?: string
  invoiceDate?: string
  invoiceAmount?: number
  sgstAmount?: number
  cgstAmount?: number
  igstAmount?: number
  totalAmount?: number
  vendorName?: string
  confidence?: number
  rawData?: any
}

export async function extractInvoiceData(documentUrl: string): Promise<InvoiceOCRData> {
  const client = new DocumentAnalysisClient(endpoint, new AzureKeyCredential(apiKey))
  const poller = await client.beginAnalyzeDocumentFromUrl("prebuilt-invoice", documentUrl)
  const result = await poller.pollUntilDone()
  
  const doc = result.documents?.[0]
  const fields = doc?.fields
  
  return {
    invoiceNumber: fields?.InvoiceId?.content,
    invoiceDate: fields?.InvoiceDate?.content,
    invoiceAmount: fields?.SubTotal?.kind === 'number' ? fields.SubTotal.value : undefined,
    totalAmount: fields?.InvoiceTotal?.kind === 'number' ? fields.InvoiceTotal.value : undefined,
    vendorName: fields?.VendorName?.content,
    confidence: doc?.confidence,
    rawData: doc
  }
}
