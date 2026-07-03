'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FileText, Eye, ZoomIn, ZoomOut } from 'lucide-react'

const ZOOM_MIN = 1
const ZOOM_MAX = 5
const ZOOM_STEP = 0.25

interface VendorDocument {
  id: string
  fileName: string
  fileSize: number
  documentUrl: string
  mimeType: string
  uploadedAt: Date
  documentType: { name: string }
  uploader: { name: string | null; email: string }
}

interface DocumentsTabProps {
  documents: VendorDocument[]
}

export function DocumentsTab({ documents }: DocumentsTabProps) {
  const [viewing, setViewing] = useState<VendorDocument | null>(null)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    setZoom(1)
  }, [viewing?.id])

  if (documents.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
          <CardDescription>Vendor compliance and registration documents</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">No documents uploaded yet</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const formatFileSize = (bytes: number) => {
    return `${(bytes / 1024).toFixed(0)} KB`
  }

  const isImage = viewing?.mimeType?.startsWith('image/')
  const viewerSrc = viewing
    ? `/api/vendors/documents/view?url=${encodeURIComponent(viewing.documentUrl)}`
    : ''

  return (
    <div className="space-y-4">
      {documents.map((doc) => (
        <Card key={doc.id}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{doc.documentType.name}</CardTitle>
              <Badge>Uploaded</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{doc.fileName}</span>
              <span className="text-muted-foreground">·</span>
              <span className="text-muted-foreground">{formatFileSize(doc.fileSize)}</span>
              <span className="text-muted-foreground">·</span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-blue-600"
                onClick={() => setViewing(doc)}
              >
                <Eye className="h-3 w-3" />
                View
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Uploaded by {doc.uploader.name || doc.uploader.email} on {new Date(doc.uploadedAt).toLocaleString()}
            </p>
          </CardContent>
        </Card>
      ))}

      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent
          className="w-[95vw] h-[80vh] max-w-none sm:max-w-none max-h-[95vh] min-h-[300px] resize overflow-hidden flex flex-col p-0 gap-0"
          onContextMenu={(e) => e.preventDefault()}
        >
          <DialogHeader className="px-6 py-4 border-b flex flex-row items-center justify-between gap-4 space-y-0">
            <DialogTitle className="text-base truncate flex-1 min-w-0">
              {viewing?.documentType.name} — {viewing?.fileName}
            </DialogTitle>
            <div className="flex items-center gap-1 shrink-0 mr-8">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setZoom((z) => Math.max(z - ZOOM_STEP, ZOOM_MIN))}
                disabled={zoom <= ZOOM_MIN}
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="text-sm tabular-nums w-14 text-center hover:underline"
                title="Reset zoom"
              >
                {Math.round(zoom * 100)}%
              </button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setZoom((z) => Math.min(z + ZOOM_STEP, ZOOM_MAX))}
                disabled={zoom >= ZOOM_MAX}
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-auto bg-muted">
            {viewing && (
              <div
                style={{
                  width: `${zoom * 100}%`,
                  height: `${zoom * 100}%`,
                  minWidth: '100%',
                  minHeight: '100%',
                }}
              >
                {isImage ? (
                  <div className="flex items-center justify-center w-full h-full p-4">
                    <img
                      src={viewerSrc}
                      alt={viewing.fileName}
                      className="max-w-full max-h-full object-contain"
                      onContextMenu={(e) => e.preventDefault()}
                      draggable={false}
                    />
                  </div>
                ) : (
                  <iframe
                    src={`${viewerSrc}#toolbar=0&navpanes=0`}
                    title={viewing.fileName}
                    className="w-full h-full border-0"
                  />
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
