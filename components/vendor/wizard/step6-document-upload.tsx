'use client'

import { useRef, useState } from 'react'
import { AlertCircle, Eye, FileText, Loader2, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  VENDOR_DOCUMENT_HELPER,
  isVendorDocumentMandatory,
  type VendorRegistrationDocumentName,
} from '@/lib/constants/vendor-document-types'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'

interface ViewerState {
  url: string
  fileName: string
  mimeType: string
}

interface DocumentTypeOption { id: string; name: string; isMandatory: boolean }

interface Step6Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
  documentTypes: DocumentTypeOption[]
  uploadEndpoint?: string
  readOnly?: boolean
}

type RowState =
  | { status: 'empty' }
  | { status: 'uploading' }
  | { status: 'uploaded'; url: string; fileName: string; fileSize: number; mimeType: string }
  | { status: 'error'; message: string }

export function Step6DocumentUpload({ data, onUpdate, error, documentTypes, uploadEndpoint, readOnly }: Step6Props) {
  const [rows, setRows] = useState<Record<string, RowState>>(() => {
    const seed: Record<string, RowState> = {}
    for (const dt of documentTypes) seed[dt.id] = { status: 'empty' }
    for (const d of data.documents ?? []) {
      if (d.documentTypeId in seed) {
        seed[d.documentTypeId] = {
          status: 'uploaded',
          url: d.url,
          fileName: d.fileName,
          fileSize: d.fileSize,
          mimeType: d.mimeType,
        }
      }
    }
    return seed
  })

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [viewing, setViewing] = useState<ViewerState | null>(null)

  function viewerSrc(blobUrl: string): string {
    return `/api/vendors/documents/view?url=${encodeURIComponent(blobUrl)}`
  }

  function syncToWizard(next: Record<string, RowState>) {
    const documents = Object.entries(next)
      .filter(([, s]) => s.status === 'uploaded')
      .map(([documentTypeId, s]) => {
        const u = s as Extract<RowState, { status: 'uploaded' }>
        return {
          documentTypeId,
          url: u.url,
          fileName: u.fileName,
          fileSize: u.fileSize,
          mimeType: u.mimeType,
        }
      })
    onUpdate({ documents })
  }

  async function handleFile(documentTypeId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    if (file.size > 10 * 1024 * 1024) {
      const next = { ...rows, [documentTypeId]: { status: 'error', message: 'File exceeds 10 MB' } as RowState }
      setRows(next); syncToWizard(next); return
    }

    const next = { ...rows, [documentTypeId]: { status: 'uploading' } as RowState }
    setRows(next)

    try {
      const fd = new FormData()
      fd.append('file', file)
      if (data.gstNumber) fd.append('gstNumber', data.gstNumber)
      if (data.panNumber) fd.append('panNumber', data.panNumber)
      const res = await fetch(uploadEndpoint ?? '/api/vendors/documents/upload', { method: 'POST', body: fd })
      if (!res.ok) {
        const { error: msg } = await res.json().catch(() => ({ error: 'Upload failed' }))
        const errored = { ...next, [documentTypeId]: { status: 'error', message: msg } as RowState }
        setRows(errored); syncToWizard(errored); return
      }
      const body = await res.json()
      const ok = {
        ...next,
        [documentTypeId]: {
          status: 'uploaded',
          url: body.documentUrl,
          fileName: body.fileName,
          fileSize: body.fileSize,
          mimeType: body.mimeType,
        } as RowState,
      }
      setRows(ok); syncToWizard(ok)
    } catch {
      const errored = { ...next, [documentTypeId]: { status: 'error', message: 'Network error' } as RowState }
      setRows(errored); syncToWizard(errored)
    }
  }

  function handleRemove(documentTypeId: string) {
    const next = { ...rows, [documentTypeId]: { status: 'empty' } as RowState }
    setRows(next); syncToWizard(next)
  }

  function pick(documentTypeId: string) {
    inputRefs.current[documentTypeId]?.click()
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Document Upload</h3>
        <p className="text-sm text-muted-foreground">
          Upload compliance documents. Items marked with{' '}
          <span className="text-destructive font-medium">*</span> are required.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="space-y-3">
        {documentTypes.map((dt) => {
          const helper =
            VENDOR_DOCUMENT_HELPER[dt.name as VendorRegistrationDocumentName] ??
            'PDF/JPG/PNG, max 10 MB'
          const row = rows[dt.id] ?? { status: 'empty' }
          const mandatory = isVendorDocumentMandatory(dt, { msmeVerified: data.msmeVerified })
          return (
            <Card key={dt.id}>
              <CardContent className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="font-medium">
                    {dt.name}
                    {mandatory && (
                      <span className="text-destructive ml-0.5" aria-label="required">*</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{helper}</p>
                  {row.status === 'error' && (
                    <p className="text-xs text-destructive mt-1">{row.message}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {row.status === 'uploaded' && (
                    <>
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm truncate max-w-[180px]">{row.fileName}</span>
                      <Badge variant="secondary">Uploaded</Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setViewing({
                            url: row.url,
                            fileName: row.fileName,
                            mimeType: row.mimeType,
                          })
                        }
                        aria-label={`View ${row.fileName}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {!readOnly && (
                        <>
                          <Button type="button" variant="ghost" size="sm" onClick={() => pick(dt.id)}>
                            Replace
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleRemove(dt.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </>
                  )}
                  {row.status === 'uploading' && (
                    <Button type="button" variant="outline" disabled>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading…
                    </Button>
                  )}
                  {!readOnly && (row.status === 'empty' || row.status === 'error') && (
                    <Button type="button" variant="outline" onClick={() => pick(dt.id)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add
                    </Button>
                  )}
                  {readOnly && row.status === 'empty' && (
                    <Badge variant="outline">Not uploaded</Badge>
                  )}
                  <input
                    ref={(el) => { inputRefs.current[dt.id] = el }}
                    type="file"
                    hidden
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFile(dt.id, e)}
                  />
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent
          className="max-w-4xl w-[90vw] h-[85vh] p-0 gap-0 flex flex-col sm:max-w-4xl"
          onContextMenu={(e) => e.preventDefault()}
        >
          <DialogHeader className="p-4 border-b">
            <DialogTitle className="truncate pr-8">{viewing?.fileName}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-hidden bg-muted">
            {viewing && (
              viewing.mimeType.startsWith('image/') ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={viewerSrc(viewing.url)}
                  alt={viewing.fileName}
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              ) : viewing.mimeType === 'application/pdf' ? (
                <iframe
                  src={viewerSrc(viewing.url)}
                  title={viewing.fileName}
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="p-6 text-sm text-muted-foreground">
                  Preview not available for {viewing.mimeType}.
                </div>
              )
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
