import type { User, Role } from '@prisma/client'

export type UserWithRole = User & { userRole: Role | null }

export type UserListFilters = {
  roleId?: string
  status?: 'active' | 'inactive' | 'all'
  searchTerm?: string
}

export type ListUsersQuery = UserListFilters & {
  page: number
  pageSize: number
}

export type UserListResult = {
  users: UserWithRole[]
  total: number
  totalPages: number
  currentPage: number
  pageSize: number
}
