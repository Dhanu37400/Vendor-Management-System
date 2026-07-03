'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AuditLogListItem } from '@/types/audit-log.types'

interface AuditLogMetadataDialogProps {
  log: AuditLogListItem | null
  onClose: () => void
}

export function AuditLogMetadataDialog({ log, onClose }: AuditLogMetadataDialogProps) {
  const open = log !== null

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Metadata</DialogTitle>
          {log && (
            <DialogDescription>
              <span className="font-mono text-xs">{log.actionType}</span> on{' '}
              <span className="font-mono text-xs">{log.entityType}</span>
              {log.entityId ? <> (<span className="font-mono text-xs">{log.entityId}</span>)</> : null}
              {' · '}
              {new Date(log.createdAt).toLocaleString()}
            </DialogDescription>
          )}
        </DialogHeader>
        {log && (
          <pre className="max-h-[60vh] overflow-auto rounded-md border bg-muted p-3 text-xs">
            {JSON.stringify(log.metadata, null, 2)}
          </pre>
        )}
      </DialogContent>
    </Dialog>
  )
}
