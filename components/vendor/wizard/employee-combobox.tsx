'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Loader2, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface EmployeeOption {
  employeeId: string
  firstName: string
  lastName: string
}

interface EmployeeListResponse {
  data: EmployeeOption[]
  totalRecord: number
}

interface EmployeeComboboxProps {
  id?: string
  value?: string
  valueLabel?: string
  onChange: (employeeId: string, fullName: string) => void
}

export function EmployeeCombobox({ id, value, valueLabel, onChange }: EmployeeComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<EmployeeOption[]>([])
  const [totalRecord, setTotalRecord] = useState<number | null>(null)
  const [lastSearched, setLastSearched] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>('')
  const containerRef = useRef<HTMLDivElement>(null)
  const requestIdRef = useRef(0)

  const fetchEmployees = useCallback(async (search: string) => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      const qs = params.toString()
      const res = await fetch(`/api/master-data/employees${qs ? `?${qs}` : ''}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const body = (await res.json()) as EmployeeListResponse
      if (requestId !== requestIdRef.current) return
      setResults(body.data)
      setTotalRecord(body.totalRecord)
      setLastSearched(search.trim())
    } catch (e) {
      if (requestId !== requestIdRef.current) return
      setError(e instanceof Error ? e.message : 'Failed to load employees')
      setResults([])
      setTotalRecord(null)
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const queryChanged = query.trim() !== (lastSearched ?? '')

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex h-9 w-full items-center justify-between rounded-md border border-kotak-grey2 bg-kotak-white px-3 py-2 text-sm shadow-xs outline-none',
          'focus-visible:border-kotak-red focus-visible:ring-kotak-red focus-visible:ring-2'
        )}
      >
        <span className={cn('truncate', !valueLabel && 'text-kotak-grey1/70')}>
          {valueLabel || 'Select employee'}
        </span>
        <ChevronDown className="size-4 opacity-50" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-kotak-grey2 bg-kotak-white shadow-md">
          <div className="p-2 border-b border-kotak-grey2">
            <div className="flex gap-2">
              <Input
                autoFocus
                placeholder="Search employees, then press Enter…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    fetchEmployees(query)
                  }
                }}
              />
              <button
                type="button"
                aria-label="Search"
                onClick={() => fetchEmployees(query)}
                disabled={loading}
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-kotak-grey2 bg-kotak-white text-kotak-black shadow-xs',
                  'hover:bg-kotak-grey2/30 disabled:cursor-not-allowed disabled:opacity-50',
                  'focus-visible:border-kotak-red focus-visible:ring-kotak-red focus-visible:ring-2 focus-visible:outline-none'
                )}
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="max-h-64 overflow-auto">
            {loading && (
              <div className="flex items-center justify-center gap-2 p-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading…
              </div>
            )}
            {!loading && error && (
              <div className="p-3 text-sm text-destructive">{error}</div>
            )}
            {!loading && !error && lastSearched === null && (
              <div className="p-3 text-sm text-muted-foreground">
                Type a name and press Enter to search
              </div>
            )}
            {!loading && !error && results.length === 0 && lastSearched !== null && (
              <div className="p-3 text-sm text-muted-foreground">No employees found</div>
            )}
            {!loading && !error && results.map((e, idx) => {
              const fullName = `${e.firstName} ${e.lastName}`
              return (
                <button
                  key={`${e.employeeId}-${idx}`}
                  type="button"
                  onClick={() => {
                    onChange(e.employeeId, fullName)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-kotak-grey2/30',
                    value === e.employeeId && 'bg-kotak-grey2/40'
                  )}
                >
                  <span className="truncate">{fullName}</span>
                  <span className="ml-2 shrink-0 text-xs text-muted-foreground">{e.employeeId}</span>
                </button>
              )
            })}
          </div>
          {!loading && !error && totalRecord !== null && results.length > 0 && (
            <div className="flex items-center justify-between border-t border-kotak-grey2 px-3 py-2 text-xs text-muted-foreground">
              <span>Showing {results.length} of {totalRecord.toLocaleString()}</span>
              {queryChanged && <span>Press Enter to search</span>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
