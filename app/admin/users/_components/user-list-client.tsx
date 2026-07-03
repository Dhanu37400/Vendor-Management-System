'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Search } from 'lucide-react'
import { toggleUserStatus, updateUserRole } from '../actions'
import type { User, Role } from '@prisma/client'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'

type UserWithRole = User & {
  userRole: Role | null
}

interface UserListClientProps {
  users: UserWithRole[]
  roles: Role[]
  currentPage: number
  totalPages: number
  total: number
  roleFilter: string
  statusFilter: string
  searchTerm: string
}

export function UserListClient({
  users,
  roles,
  currentPage,
  totalPages,
  total,
  roleFilter,
  statusFilter,
  searchTerm,
}: UserListClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [input, setInput] = useState(searchTerm)

  useEffect(() => {
    setInput(searchTerm)
  }, [searchTerm])

  useEffect(() => {
    const trimmed = input.trim()
    if (trimmed === searchTerm) return

    const timer = setTimeout(() => {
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
    }, 300)

    return () => clearTimeout(timer)
  }, [input, searchTerm, searchParams, router])

  const updateURL = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === 'all' || !value) {
      params.delete(key)
    } else {
      params.set(key, value)
    }
    // Reset to page 1 when filters change
    if (key !== 'page') {
      params.delete('page')
    }
    router.push(`?${params.toString()}`)
  }

  const handleToggle = (userId: string, currentStatus: boolean) => {
    startTransition(async () => {
      await toggleUserStatus(userId, !currentStatus)
    })
  }

  const handleRoleChange = (userId: string, newRoleId: string) => {
    startTransition(async () => {
      await updateUserRole(userId, newRoleId)
    })
  }
  
  const clearFilters = () => {
    router.push('/admin/users')
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-kotak-black/50" />
          <Input
            type="search"
            placeholder="Search by name or email..."
            aria-label="Search users"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={roleFilter} onValueChange={(value) => updateURL('role', value)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {roles.map((role) => (
              <SelectItem key={role.id} value={role.id}>
                {role.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={(value) => updateURL('status', value)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>

        <Badge variant="secondary">{total} users found</Badge>
      </div>

      {users.length > 0 ? (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Employee Id</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name || 'N/A'}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.employeeId || '-'}</TableCell>
                    <TableCell>
                      <Select
                        value={user.roleId ?? ''}
                        onValueChange={(newRoleId) => handleRoleChange(user.id, newRoleId)}
                        disabled={isPending}
                      >
                        <SelectTrigger className="w-[180px]">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.isActive ? 'default' : 'secondary'}>
                        {user.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={user.isActive}
                        onCheckedChange={() => handleToggle(user.id, user.isActive)}
                        disabled={isPending}
                        aria-label="Toggle user status"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{user.userRole?.name || 'No Role'}</Badge>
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
                    onClick={() => currentPage > 1 && updateURL('page', String(currentPage - 1))}
                    className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                    size="default"
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => updateURL('page', String(page))}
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
                    onClick={() => currentPage < totalPages && updateURL('page', String(currentPage + 1))}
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
            <h3 className="text-2xl font-bold tracking-tight">No users found</h3>
            <p className="text-sm text-muted-foreground">
              {searchTerm
                ? `No users found matching "${searchTerm}"`
                : 'Try adjusting your filters.'}
            </p>
            <Button className="mt-4" onClick={clearFilters}>Clear Filters</Button>
          </div>
        </div>
      )}
    </div>
  )
}
