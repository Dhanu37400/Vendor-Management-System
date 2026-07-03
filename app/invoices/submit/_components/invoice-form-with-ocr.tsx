'use client'

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import { submitInvoiceWithOCR } from '../actions'
import { Loader2, FileText } from 'lucide-react'

interface Vendor {
  id: string
  businessName: string
}

interface InvoiceFormProps {
  vendors: Vendor[]
  userVendor: Vendor | null
}

export function InvoiceFormWithOCR({ vendors, userVendor }: InvoiceFormProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [ocrData, setOcrData] = useState<any>(null)
  const [fileName, setFileName] = useState<string>('')
  const [error, setError] = useState<string>('')

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const maxSize = 20 * 1024 * 1024
    if (file.size > maxSize) {
      setError('File size must be less than 20MB')
      return
    }

    setFileName(file.name)
    setIsProcessing(true)
    setError('')

    const formData = new FormData()
    formData.append('invoiceFile', file)

    try {
      const result = await fetch('/api/invoices/extract', {
        method: 'POST',
        body: formData
      })

      if (!result.ok) throw new Error('OCR extraction failed')

      const data = await result.json()
      setOcrData(data)
    } catch (err) {
      setError('Failed to extract invoice data. Please fill manually.')
      console.error(err)
    } finally {
      setIsProcessing(false)
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsProcessing(true)

    const formData = new FormData(e.currentTarget)
    
    try {
      await submitInvoiceWithOCR(formData)
    } catch (err: any) {
      setError(err.message || 'Failed to submit invoice')
      setIsProcessing(false)
    }
  }

  function getConfidenceBadge(confidence?: number) {
    if (!confidence) return null
    const percent = Math.round(confidence * 100)
    const variant = percent > 90 ? 'default' : percent > 70 ? 'secondary' : 'outline'
    return <Badge variant={variant}>{percent}% confident</Badge>
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-destructive/15 text-destructive px-4 py-3 rounded-md text-sm">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="invoiceFile">Upload Invoice Document</Label>
        <div className="flex items-center gap-2">
          <Input
            id="invoiceFile"
            name="invoiceFile"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.gif"
            onChange={handleFileUpload}
            disabled={isProcessing}
            className="cursor-pointer"
          />
          {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>
        {fileName && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="h-4 w-4" />
            {fileName}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Supported formats: PDF, JPG, PNG, GIF (max 20MB)
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="vendorId">Vendor *</Label>
          {userVendor && <input type="hidden" name="vendorId" value={userVendor.id} />}
          <select
            id="vendorId"
            name={userVendor ? undefined : "vendorId"}
            required={!userVendor}
            disabled={userVendor !== null}
            defaultValue={userVendor?.id || ''}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {!userVendor && <option value="">Select vendor</option>}
            {vendors.map(vendor => (
              <option key={vendor.id} value={vendor.id}>{vendor.businessName}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="invoiceNumber">Invoice Number *</Label>
            {ocrData?.invoiceNumber && getConfidenceBadge(ocrData.confidence)}
          </div>
          <Input
            id="invoiceNumber"
            name="invoiceNumber"
            required
            defaultValue={ocrData?.invoiceNumber || ''}
            key={ocrData?.invoiceNumber}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="invoiceDate">Invoice Date *</Label>
            {ocrData?.invoiceDate && getConfidenceBadge(ocrData.confidence)}
          </div>
          <Input
            id="invoiceDate"
            name="invoiceDate"
            type="date"
            required
            defaultValue={ocrData?.invoiceDate || ''}
            key={ocrData?.invoiceDate}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="invoiceAmount">Invoice Amount *</Label>
            {ocrData?.invoiceAmount && getConfidenceBadge(ocrData.confidence)}
          </div>
          <Input
            id="invoiceAmount"
            name="invoiceAmount"
            type="number"
            step="0.01"
            required
            defaultValue={ocrData?.invoiceAmount || ''}
            key={ocrData?.invoiceAmount}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sgstAmount">SGST Amount</Label>
          <Input
            id="sgstAmount"
            name="sgstAmount"
            type="number"
            step="0.01"
            defaultValue={ocrData?.sgstAmount || '0'}
            key={ocrData?.sgstAmount}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="cgstAmount">CGST Amount</Label>
          <Input
            id="cgstAmount"
            name="cgstAmount"
            type="number"
            step="0.01"
            defaultValue={ocrData?.cgstAmount || '0'}
            key={ocrData?.cgstAmount}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="igstAmount">IGST Amount</Label>
          <Input
            id="igstAmount"
            name="igstAmount"
            type="number"
            step="0.01"
            defaultValue={ocrData?.igstAmount || '0'}
            key={ocrData?.igstAmount}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" rows={3} />
      </div>

      <input type="hidden" name="documentUrl" value={ocrData?.documentUrl || ''} />
      <input type="hidden" name="ocrData" value={ocrData ? JSON.stringify(ocrData.rawData) : ''} />
      <input type="hidden" name="ocrConfidence" value={ocrData?.confidence || ''} />

      <div className="flex gap-2">
        <Button type="submit" disabled={isProcessing}>
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            'Submit Invoice'
          )}
        </Button>
        <Link href="/invoices">
          <Button type="button" variant="outline" disabled={isProcessing}>
            Cancel
          </Button>
        </Link>
      </div>
    </form>
  )
}
