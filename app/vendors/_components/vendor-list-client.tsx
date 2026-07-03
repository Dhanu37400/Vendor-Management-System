'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Eye, Power, Pencil } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from '@/components/ui/pagination'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

const ALL_STATUSES = 'all'

type VendorWithRelations = {
  id: string
  businessName: string
  status: string
  gstNumber: string | null
  _count: { contacts: number; bankAccounts: number }
}

interface VendorListClientProps {
  vendors: VendorWithRelations[]
  searchTerm: string
  statusFilter: string
  currentPage: number
  totalPages: number
  total: number
  pageSize: number
  canActivate: boolean
  canUpdate: boolean
}

function getStatusVariant(status: string): 'default' | 'secondary' | 'info' | 'success' | 'warning' | 'outline' {
  switch (status) {
    case VENDOR_STATUS.ACTIVE: return 'success'
    case VENDOR_STATUS.PENDING_REVIEW: return 'warning'
    case VENDOR_STATUS.INACTIVE: return 'secondary'
    case VENDOR_STATUS.DRAFT: return 'default'
    default: return 'secondary'
  }
}

export function VendorListClient({
  vendors,
  searchTerm,
  statusFilter,
  currentPage,
  totalPages,
  total,
  pageSize,
  canActivate,
  canUpdate,
}: VendorListClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [input, setInput] = useState(searchTerm)
  const [selectedStatus, setSelectedStatus] = useState(statusFilter || ALL_STATUSES)

  useEffect(() => {
    setInput(searchTerm)
  }, [searchTerm])

  useEffect(() => {
    setSelectedStatus(statusFilter || ALL_STATUSES)
  }, [statusFilter])

  const runSearch = () => {
    const trimmed = input.trim()

    const params = new URLSearchParams(searchParams.toString())
    if (trimmed) {
      params.set('q', trimmed)
    } else {
      params.delete('q')
    }
    if (selectedStatus && selectedStatus !== ALL_STATUSES) {
      params.set('status', selectedStatus)
    } else {
      params.delete('status')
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
        className="flex flex-wrap items-center gap-2"
      >
        <div className="relative flex-1 min-w-[16rem] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-kotak-black/50" />
          <Input
            type="search"
            placeholder="Search by name or GST number..."
            aria-label="Search vendors"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select
          value={selectedStatus}
          onValueChange={setSelectedStatus}
        >
          <SelectTrigger className="w-[12rem]" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES}>All statuses</SelectItem>
            {Object.values(VENDOR_STATUS).map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button type="submit" variant="outline" aria-label="Search">
          <Search className="size-4" />
        </Button>
      </form>

      {vendors.length === 0 ? (
        <div className="rounded-lg border border-kotak-grey2 p-8 text-center">
          <p className="text-kotak-black/60">
            {searchTerm || statusFilter
              ? 'No vendors found matching the current filters'
              : 'No vendors registered yet'
            }
          </p>
          {(searchTerm || statusFilter) && (
            <Button
              variant="link"
              onClick={() => {
                setInput('')
                const params = new URLSearchParams(searchParams.toString())
                params.delete('q')
                params.delete('status')
                params.delete('page')
                const qs = params.toString()
                startTransition(() => {
                  router.replace(qs ? `?${qs}` : '?')
                })
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4" data-pending={isPending ? '' : undefined}>
          <div className="rounded-lg border border-kotak-grey2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business Name</TableHead>
                  <TableHead>GST Number</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Contacts</TableHead>
                  <TableHead className="text-center">Bank Accounts</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendors.map(vendor => (
                  <TableRow key={vendor.id}>
                    <TableCell className="font-medium">{vendor.businessName}</TableCell>
                    <TableCell>{vendor.gstNumber || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(vendor.status)}>
                        {vendor.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">{vendor._count.contacts}</TableCell>
                    <TableCell className="text-center">{vendor._count.bankAccounts}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/vendors/${vendor.id}`}>
                          <Button variant="outline" size="sm" aria-label="View vendor">
                            <Eye className="size-4" />
                          </Button>
                        </Link>
                        {canUpdate && vendor.status === VENDOR_STATUS.ACTIVE && (
                          <Link href={`/vendors/update/${vendor.id}/wizard`}>
                            <Button variant="outline" size="sm">
                              <Pencil className="size-4 mr-1" />
                              Update
                            </Button>
                          </Link>
                        )}
                        {canActivate && vendor.status === VENDOR_STATUS.INACTIVE && (
                          <Link href={`/vendors/activate/${vendor.id}/wizard`}>
                            <Button variant="outline" size="sm">
                              <Power className="size-4 mr-1" />
                              Activate
                            </Button>
                          </Link>
                        )}
                      </div>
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
            Showing {startIndex + 1} to {Math.min(startIndex + pageSize, total)} of {total} vendors
          </div>
        </div>
      )}
    </>
  )
}
