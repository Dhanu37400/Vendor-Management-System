'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ChangesTab } from '@/app/vendors/[vendorId]/_components/changes-tab'
import type { VendorDiff } from '@/lib/vendor/vendor-diff'
import type { AuditLogListItem } from '@/types/audit-log.types'

interface AuditLogDiffDialogProps {
  log: AuditLogListItem | null
  onClose: () => void
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function renderValue(value: unknown): string {
  if (value === undefined) return '—'
  if (value === null) return 'null'
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function isVendorDiff(value: unknown): value is VendorDiff {
  if (!isPlainObject(value)) return false
  const meta = (value as Record<string, unknown>).meta
  return (
    isPlainObject(meta) &&
    'diffComputedAt' in meta &&
    'changedFieldCount' in meta &&
    'vendor' in value &&
    'profile' in value
  )
}

export function AuditLogDiffDialog({ log, onClose }: AuditLogDiffDialogProps) {
  const open = log !== null

  const isVendorUpdateDiff =
    log != null &&
    log.actionType === 'UPDATE' &&
    log.entityType === 'VENDOR' &&
    isVendorDiff(log.newValues)

  let body: React.ReactNode = null
  if (log) {
    if (isVendorUpdateDiff) {
      body = (
        <div className="max-h-[70vh] overflow-y-auto">
          <ChangesTab
            diff={log.newValues as unknown as VendorDiff}
            submittedBy={log.user?.name ?? log.user?.email ?? 'Unknown'}
            submittedAt={log.createdAt}
          />
        </div>
      )
    } else {
      const oldVal = log.oldValues
      const newVal = log.newValues

      if (!isPlainObject(oldVal) || !isPlainObject(newVal)) {
        body = (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h4 className="mb-2 text-sm font-semibold">Old Values</h4>
              <pre className="max-h-[60vh] overflow-auto rounded-md border bg-muted p-3 text-xs">
                {JSON.stringify(oldVal, null, 2)}
              </pre>
            </div>
            <div>
              <h4 className="mb-2 text-sm font-semibold">New Values</h4>
              <pre className="max-h-[60vh] overflow-auto rounded-md border bg-muted p-3 text-xs">
                {JSON.stringify(newVal, null, 2)}
              </pre>
            </div>
          </div>
        )
      } else {
        const keys = Array.from(new Set([...Object.keys(oldVal), ...Object.keys(newVal)]))
          .filter((k) => JSON.stringify(oldVal[k]) !== JSON.stringify(newVal[k]))
          .sort()

        if (keys.length === 0) {
          body = (
            <p className="text-sm text-muted-foreground">No field-level differences detected.</p>
          )
        } else {
          body = (
            <div className="max-h-[60vh] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[30%]">Field</TableHead>
                    <TableHead className="w-[35%]">Old</TableHead>
                    <TableHead className="w-[35%]">New</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {keys.map((k) => (
                    <TableRow key={k}>
                      <TableCell className="font-mono text-xs">{k}</TableCell>
                      <TableCell className="text-xs">
                        <span className="block max-w-xs truncate" title={renderValue(oldVal[k])}>
                          {renderValue(oldVal[k])}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="block max-w-xs truncate" title={renderValue(newVal[k])}>
                          {renderValue(newVal[k])}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )
        }
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className={isVendorUpdateDiff ? 'sm:max-w-5xl' : 'sm:max-w-3xl'}>
        <DialogHeader>
          <DialogTitle>Audit Diff</DialogTitle>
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
        {body}
      </DialogContent>
    </Dialog>
  )
}
