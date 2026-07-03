import { extractInvoiceData } from '../lib/integrations/azure/azure-ocr'

async function testAzureOCR() {
  console.log('🧪 Testing Azure Form Recognizer OCR...\n')

  const testInvoiceUrl = process.argv[2]

  if (!testInvoiceUrl) {
    console.error('❌ Please provide a test invoice URL')
    console.error('Usage: ts-node scripts/test-azure-ocr.ts <invoice-url>')
    process.exit(1)
  }

  try {
    console.log('📄 Analyzing invoice:', testInvoiceUrl)
    console.log('⏳ Processing (this may take 5-10 seconds)...\n')

    const result = await extractInvoiceData(testInvoiceUrl)

    console.log('✅ OCR extraction successful!\n')
    console.log('📊 Extracted Data:')
    console.log('   Invoice Number:', result.invoiceNumber || 'N/A')
    console.log('   Invoice Date:', result.invoiceDate || 'N/A')
    console.log('   Invoice Amount:', result.invoiceAmount || 'N/A')
    console.log('   Total Amount:', result.totalAmount || 'N/A')
    console.log('   Vendor Name:', result.vendorName || 'N/A')
    console.log('   Confidence:', result.confidence ? `${(result.confidence * 100).toFixed(1)}%` : 'N/A')
    console.log('\n✨ Azure Form Recognizer is configured correctly!')
  } catch (error: any) {
    console.error('❌ Test failed:', error.message)
    console.error('\n💡 Check your .env.local file:')
    console.error('   - AZURE_FORM_RECOGNIZER_ENDPOINT')
    console.error('   - AZURE_FORM_RECOGNIZER_KEY')
    throw error
  }
}

testAzureOCR()
