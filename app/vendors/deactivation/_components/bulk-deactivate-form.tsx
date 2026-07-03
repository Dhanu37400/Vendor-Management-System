'use client'

import { useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { AlertCircle, Loader2, Upload } from 'lucide-react'
import { bulkDeactivateVendors } from '../actions'
import type { BulkDeactivateSummary } from '@/lib/dto/vendor-bulk-deactivation.dto'

export function BulkDeactivateForm() {
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<BulkDeactivateSummary | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSummary(null)
    if (!file) {
      setError('Please choose a file to upload.')
      return
    }
    const formData = new FormData()
    formData.append('file', file)

    startTransition(async () => {
      const res = await bulkDeactivateVendors(formData)
      if (!res.success) {
        setError(res.error)
        requestAnimationFrame(() =>
          errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        )
        return
      }
      setSummary(res.summary)
      setFile(null)
      formRef.current?.reset()
    })
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          ref={errorRef}
          role="alert"
          className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Upload file</CardTitle>
          <CardDescription>
            Expected columns: <code>INC_TAX_PAN_NO</code>, <code>VENDOR_CODE</code>,{' '}
            <code>VENDOR_NAME</code>, <code>Status</code>. Every row is matched on PAN +
            Vendor Code and set to <strong>Inactive</strong>. Accepts <code>.csv</code>,{' '}
            <code>.xlsx</code>, or <code>.xls</code> (max 5 MB).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="file">Vendor file</Label>
              <Input
                id="file"
                name="file"
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                disabled={isPending}
              />
            </div>
            <Button type="submit" disabled={isPending || !file}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing…
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Deactivate Vendors
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {summary && <BulkDeactivateResults summary={summary} />}
    </div>
  )
}

function BulkDeactivateResults({ summary }: { summary: BulkDeactivateSummary }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <Badge variant="outline">Total rows: {summary.totalRows}</Badge>
        <Badge variant="secondary">Deactivated: {summary.deactivated.length}</Badge>
        <Badge variant="outline">Skipped: {summary.skipped.length}</Badge>
        <Badge variant={summary.errors.length > 0 ? 'default' : 'outline'}>
          Errors: {summary.errors.length}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Deactivated ({summary.deactivated.length})</CardTitle>
          <CardDescription>Vendors transitioned to Inactive.</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.deactivated.length === 0 ? (
            <p className="text-sm text-muted-foreground">No vendors were deactivated.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PAN</TableHead>
                  <TableHead>Vendor Code</TableHead>
                  <TableHead>Business Name</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.deactivated.map((v) => (
                  <TableRow key={v.vendorId}>
                    <TableCell className="font-medium">{v.panNumber}</TableCell>
                    <TableCell>{v.vendorCode}</TableCell>
                    <TableCell>{v.businessName}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {summary.skipped.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skipped ({summary.skipped.length})</CardTitle>
            <CardDescription>Already Inactive — no change made.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Row</TableHead>
                  <TableHead>PAN</TableHead>
                  <TableHead>Vendor Code</TableHead>
                  <TableHead>Business Name</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.skipped.map((v, i) => (
                  <TableRow key={`${v.rowNumber}-${i}`}>
                    <TableCell>{v.rowNumber}</TableCell>
                    <TableCell className="font-medium">{v.panNumber}</TableCell>
                    <TableCell>{v.vendorCode}</TableCell>
                    <TableCell>{v.businessName}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {summary.errors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Errors ({summary.errors.length})</CardTitle>
            <CardDescription>Rows that could not be processed.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Row</TableHead>
                  <TableHead>PAN</TableHead>
                  <TableHead>Vendor Code</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.errors.map((e, i) => (
                  <TableRow key={`${e.rowNumber}-${i}`}>
                    <TableCell>{e.rowNumber}</TableCell>
                    <TableCell className="font-medium">{e.panNumber || '-'}</TableCell>
                    <TableCell>{e.vendorCode || '-'}</TableCell>
                    <TableCell className="text-destructive">{e.reason}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
