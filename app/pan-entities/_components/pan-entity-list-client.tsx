'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Eye } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from '@/components/ui/pagination'

type PanEntityWithCount = {
  id: string
  panHolderName: string
  panNumber: string
  entityType: string | null
  _count: { vendors: number }
}

interface PanEntityListClientProps {
  panEntities: PanEntityWithCount[]
  searchTerm: string
  currentPage: number
  totalPages: number
  total: number
  pageSize: number
}

export function PanEntityListClient({
  panEntities,
  searchTerm,
  currentPage,
  totalPages,
  total,
  pageSize,
}: PanEntityListClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [input, setInput] = useState(searchTerm)

  useEffect(() => {
    setInput(searchTerm)
  }, [searchTerm])

  const runSearch = () => {
    const trimmed = input.trim()
    if (trimmed === searchTerm) return

    const params = new URLSearchParams(searchParams.toString())
    if (trimmed) {
      params.set('q', trimmed)
    } else {
      params.delete('q')
    }
    params.delete('page')
    const qs = params.toString()
    startTransition(() => {
      router.replace(qs ? `?${qs}` : '?')
    })
  }

  const goToPage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString())
    if (page <= 1) {
      params.delete('page')
    } else {
      params.set('page', String(page))
    }
    const qs = params.toString()
    startTransition(() => {
      router.replace(qs ? `?${qs}` : '?')
    })
  }

  const startIndex = (currentPage - 1) * pageSize

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          runSearch()
        }}
        className="flex items-center gap-2 max-w-md"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-kotak-black/50" />
          <Input
            type="search"
            placeholder="Search by PAN holder name or PAN number..."
            aria-label="Search PAN entities"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="outline" aria-label="Search">
          <Search className="size-4" />
        </Button>
      </form>

      {panEntities.length === 0 ? (
        <div className="rounded-lg border border-kotak-grey2 p-8 text-center">
          <p className="text-kotak-black/60">
            {searchTerm
              ? `No PAN entities found matching "${searchTerm}"`
              : 'No PAN entities found'
            }
          </p>
          {searchTerm && (
            <Button
              variant="link"
              onClick={() => {
                setInput('')
                const params = new URLSearchParams(searchParams.toString())
                params.delete('q')
                params.delete('page')
                const qs = params.toString()
                startTransition(() => {
                  router.replace(qs ? `?${qs}` : '?')
                })
              }}
            >
              Clear search
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4" data-pending={isPending ? '' : undefined}>
          <div className="rounded-lg border border-kotak-grey2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PAN Holder Name</TableHead>
                  <TableHead>PAN Number</TableHead>
                  <TableHead>Entity Type</TableHead>
                  <TableHead className="text-right">Vendors</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {panEntities.map((entity) => (
                  <TableRow key={entity.id}>
                    <TableCell className="font-medium">{entity.panHolderName}</TableCell>
                    <TableCell className="font-mono">{entity.panNumber}</TableCell>
                    <TableCell>{entity.entityType || 'N/A'}</TableCell>
                    <TableCell className="text-right">{entity._count.vendors}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/pan-entities/${entity.id}`}>
                        <Button variant="outline" size="sm" aria-label="View PAN entity">
                          <Eye className="size-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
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
                  />
                </PaginationItem>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => goToPage(page)}
                          isActive={currentPage === page}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  } else if (page === currentPage - 2 || page === currentPage + 2) {
                    return <PaginationEllipsis key={page} />
                  }
                  return null
                })}

                <PaginationItem>
                  <PaginationNext
                    onClick={() => currentPage < totalPages && goToPage(currentPage + 1)}
                    className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}

          <div className="text-sm text-kotak-black/60">
            Showing {startIndex + 1} to {Math.min(startIndex + pageSize, total)} of {total} PAN entities
          </div>
        </div>
      )}
    </>
  )
}
