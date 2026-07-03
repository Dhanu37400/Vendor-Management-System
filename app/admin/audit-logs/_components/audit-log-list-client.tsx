'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Search } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'

import type { AuditLogListItem, FilterMode } from '@/types/audit-log.types'
import { AuditLogDiffDialog } from './audit-log-diff-dialog'
import { AuditLogMetadataDialog } from './audit-log-metadata-dialog'

const ALL = '__all__'

interface UserOption {
  id: string
  name: string | null
  email: string
}

interface FilterState {
  userId: string
  actionType: string
  entityType: string
  entityId: string
  status: string
  dateFrom: string
  dateTo: string
  mode: FilterMode
}

interface AuditLogListClientProps {
  logs: AuditLogListItem[]
  total: number
  totalPages: number
  currentPage: number
  actionTypes: readonly string[]
  entityTypes: readonly string[]
  users: UserOption[]
  filters: FilterState
}

export function AuditLogListClient({
  logs,
  total,
  totalPages,
  currentPage,
  actionTypes,
  entityTypes,
  users,
  filters,
}: AuditLogListClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const [openLog, setOpenLog] = useState<AuditLogListItem | null>(null)
  const [openMetaLog, setOpenMetaLog] = useState<AuditLogListItem | null>(null)
  const [draft, setDraft] = useState<FilterState>(filters)

  // Re-sync the draft whenever the applied filters change (navigation, clear, etc.)
  useEffect(() => {
    setDraft(filters)
  }, [filters])

  const setField = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  // Pagination only — keeps the currently applied filters from the URL.
  const goToPage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', String(page))
    router.push(`?${params.toString()}`)
  }

  // Apply all staged filters at once. Triggered by the search button / Enter.
  const runSearch = () => {
    const params = new URLSearchParams()
    if (draft.userId) params.set('userId', draft.userId)
    if (draft.actionType) params.set('actionType', draft.actionType)
    if (draft.entityType) params.set('entityType', draft.entityType)
    if (draft.entityId.trim()) params.set('entityId', draft.entityId.trim())
    if (draft.status) params.set('status', draft.status)
    if (draft.dateFrom) params.set('dateFrom', draft.dateFrom)
    if (draft.dateTo) params.set('dateTo', draft.dateTo)
    if (draft.mode === 'OR') params.set('mode', draft.mode)
    const qs = params.toString()
    startTransition(() => {
      router.replace(qs ? `?${qs}` : '?')
    })
  }

  const clearFilters = () => {
    router.push('/admin/audit-logs')
  }

  const formatDateTime = (d: Date) => new Date(d).toLocaleString()

  const PAGE_WINDOW = 10
  const windowStart = Math.max(
    1,
    Math.min(currentPage - Math.floor(PAGE_WINDOW / 2), totalPages - PAGE_WINDOW + 1),
  )
  const windowEnd = Math.min(totalPages, windowStart + PAGE_WINDOW - 1)
  const pageNumbers = Array.from({ length: windowEnd - windowStart + 1 }, (_, i) => windowStart + i)

  const userDisplay = (log: AuditLogListItem) =>
    log.user?.name ?? log.user?.email ?? (log.userId ? log.userId : 'System')

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded-md border p-3">
        <div className="flex flex-col gap-1">
          <Label className="text-xs">User</Label>
          <Select
            value={draft.userId || ALL}
            onValueChange={(v) => setField('userId', v === ALL ? '' : v)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All users" />
            </SelectTrigger>
            <SelectContent className="max-h-72 overflow-y-auto">
              <SelectItem value={ALL}>All users</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name ?? u.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Action Type</Label>
          <Select
            value={draft.actionType || ALL}
            onValueChange={(v) => setField('actionType', v === ALL ? '' : v)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All actions" />
            </SelectTrigger>
            <SelectContent className="max-h-72 overflow-y-auto">
              <SelectItem value={ALL}>All actions</SelectItem>
              {actionTypes.map((a) => (
                <SelectItem key={a} value={a}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Entity Type</Label>
          <Select
            value={draft.entityType || ALL}
            onValueChange={(v) => setField('entityType', v === ALL ? '' : v)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All entities" />
            </SelectTrigger>
            <SelectContent className="max-h-72 overflow-y-auto">
              <SelectItem value={ALL}>All entities</SelectItem>
              {entityTypes.map((e) => (
                <SelectItem key={e} value={e}>
                  {e}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Entity Id</Label>
          <Input
            value={draft.entityId}
            onChange={(e) => setField('entityId', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                runSearch()
              }
            }}
            placeholder="Entity id"
            className="w-[200px]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Status</Label>
          <Select
            value={draft.status || ALL}
            onValueChange={(v) => setField('status', v === ALL ? '' : v)}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Any</SelectItem>
              <SelectItem value="Success">Success</SelectItem>
              <SelectItem value="Failure">Failure</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Date From</Label>
          <Input
            type="date"
            value={draft.dateFrom}
            onChange={(e) => setField('dateFrom', e.target.value)}
            className="w-[160px]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Date To</Label>
          <Input
            type="date"
            value={draft.dateTo}
            onChange={(e) => setField('dateTo', e.target.value)}
            className="w-[160px]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label className="text-xs">Match</Label>
          <Select
            value={draft.mode}
            onValueChange={(v) => setField('mode', v as FilterMode)}
          >
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="AND">AND</SelectItem>
              <SelectItem value="OR">OR</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" onClick={runSearch} aria-label="Search">
            <Search className="size-4" />
            Search
          </Button>
          <Button variant="outline" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
          <Badge variant="secondary">{total} entries</Badge>
        </div>
      </div>

      {logs.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity Type</TableHead>
                  <TableHead>Entity Id</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Metadata</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const isVendorUpdateDiff =
                    log.actionType === 'UPDATE' &&
                    log.entityType === 'VENDOR' &&
                    log.newValues != null &&
                    typeof log.newValues === 'object' &&
                    !Array.isArray(log.newValues) &&
                    'meta' in (log.newValues as Record<string, unknown>)
                  const hasDiff =
                    isVendorUpdateDiff ||
                    (log.oldValues != null && log.newValues != null)
                  const hasMetadata =
                    log.metadata != null &&
                    !(typeof log.metadata === 'object' &&
                      !Array.isArray(log.metadata) &&
                      Object.keys(log.metadata as Record<string, unknown>).length === 0)
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell>{userDisplay(log)}</TableCell>
                      <TableCell className="font-mono text-xs">{log.actionType}</TableCell>
                      <TableCell className="font-mono text-xs">{log.entityType}</TableCell>
                      <TableCell className="font-mono text-xs">{log.entityId ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={log.status === 'Success' ? 'success' : 'warning'}>
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!hasMetadata}
                          onClick={() => setOpenMetaLog(log)}
                        >
                          View
                        </Button>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!hasDiff}
                          onClick={() => setOpenLog(log)}
                        >
                          View Diff
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          {totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => currentPage > 1 && goToPage(currentPage - 1)}
                    className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                    size="default"
                  />
                </PaginationItem>
                {pageNumbers.map((page) => (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => goToPage(page)}
                      isActive={currentPage === page}
                      className="cursor-pointer"
                      size="icon"
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => currentPage < totalPages && goToPage(currentPage + 1)}
                    className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                    size="default"
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed shadow-sm">
          <div className="flex flex-col items-center gap-1 text-center">
            <h3 className="text-2xl font-bold tracking-tight">No audit logs found</h3>
            <p className="text-sm text-muted-foreground">Try adjusting your filters.</p>
            <Button className="mt-4" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </div>
      )}

      <AuditLogDiffDialog log={openLog} onClose={() => setOpenLog(null)} />
      <AuditLogMetadataDialog log={openMetaLog} onClose={() => setOpenMetaLog(null)} />
    </div>
  )
}
