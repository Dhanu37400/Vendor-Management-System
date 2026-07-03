import { BlobServiceClient } from "@azure/storage-blob"

const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING!
const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || "invoice-documents"
const vendorDocumentsContainer = process.env.AZURE_VENDOR_DOCUMENTS_CONTAINER || "vendor-documents"

function buildBlobName(fileName: string, folder?: string): string {
  const safeFile = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9.-]/g, '_')}`
  if (!folder) return safeFile
  const safeFolder = folder.trim().replace(/[^a-zA-Z0-9-]/g, '_')
  if (!safeFolder) return safeFile
  return `${safeFolder}/${safeFile}`
}

export async function uploadInvoiceDocument(
  file: Buffer,
  fileName: string,
  mimeType: string,
  folder?: string,
): Promise<string> {
  const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString)
  const containerClient = blobServiceClient.getContainerClient(containerName)

  await containerClient.createIfNotExists()

  const blobName = buildBlobName(fileName, folder)
  const blockBlobClient = containerClient.getBlockBlobClient(blobName)

  await blockBlobClient.upload(file, file.length, {
    blobHTTPHeaders: { blobContentType: mimeType }
  })

  return blockBlobClient.url
}

export async function uploadVendorDocument(
  file: Buffer,
  fileName: string,
  mimeType: string,
  folder?: string,
): Promise<string> {
  const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString)
  const containerClient = blobServiceClient.getContainerClient(vendorDocumentsContainer)

  await containerClient.createIfNotExists()

  const blobName = buildBlobName(fileName, folder)
  const blockBlobClient = containerClient.getBlockBlobClient(blobName)

  await blockBlobClient.upload(file, file.length, {
    blobHTTPHeaders: { blobContentType: mimeType },
  })

  return blockBlobClient.url
}
