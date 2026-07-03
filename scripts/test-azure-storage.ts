import { uploadInvoiceDocument } from '../lib/integrations/azure/azure-storage'
import * as fs from 'fs'
import * as path from 'path'

async function testAzureStorage() {
  console.log('🧪 Testing Azure Blob Storage...\n')

  try {
    const testFile = Buffer.from('Test invoice document content')
    const fileName = 'test-invoice.txt'
    const mimeType = 'text/plain'

    console.log('📤 Uploading test file...')
    const url = await uploadInvoiceDocument(testFile, fileName, mimeType)

    console.log('✅ Upload successful!')
    console.log('📍 Blob URL:', url)
    console.log('\n✨ Azure Blob Storage is configured correctly!')
  } catch (error: any) {
    console.error('❌ Test failed:', error.message)
    console.error('\n💡 Check your .env.local file:')
    console.error('   - AZURE_STORAGE_CONNECTION_STRING')
    console.error('   - AZURE_STORAGE_CONTAINER_NAME')
    throw error
  }
}

testAzureStorage()
