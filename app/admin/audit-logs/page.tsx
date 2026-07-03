import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { auditLogService } from '@/lib/services/audit-log.service'
import { userRepository } from '@/lib/repositories/user.repository'
import { AuditLogListClient } from './_components/audit-log-list-client'
import { H2, Body } from '@/components/ui/typography'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  AUDIT_ACTION_TYPES,
  AUDIT_ENTITY_TYPES,
  AuditStatus,
  type FilterMode,
  type AuditLogListFilters,
} from '@/types/audit-log.types'

const PAGE_SIZE = 10

type RawSearchParams = {
  page?: string
  userId?: string
  actionType?: string
  entityType?: string
  entityId?: string
  status?: string
  dateFrom?: string
  dateTo?: string
  mode?: string
}

function parseDate(value: string | undefined, endOfDay = false): Date | undefined {
  if (!value) return undefined
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return undefined
  if (endOfDay) d.setHours(23, 59, 59, 999)
  return d
}

function parseFilters(sp: RawSearchParams): AuditLogListFilters {
  const mode: FilterMode = sp.mode === 'OR' ? 'OR' : 'AND'
  const status: AuditStatus | undefined =
    sp.status === AuditStatus.Success || sp.status === AuditStatus.Failure
      ? sp.status
      : undefined

  return {
    userId: sp.userId || undefined,
    actionType: sp.actionType || undefined,
    entityType: sp.entityType || undefined,
    entityId: sp.entityId?.trim() || undefined,
    status,
    dateFrom: parseDate(sp.dateFrom),
    dateTo: parseDate(sp.dateTo, true),
    mode,
  }
}

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>
}) {
  await requirePermission(PERMISSIONS.AUDIT_READ)

  const raw = await searchParams
  const currentPage = Number(raw.page) || 1
  const filters = parseFilters(raw)

  const [result, users] = await Promise.all([
    auditLogService.listAuditLogs({
      ...filters,
      page: currentPage,
      pageSize: PAGE_SIZE,
    }),
    userRepository.findManyWithRole({}, { skip: 0, take: 200 }),
  ])

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b">
        <div className="flex items-center gap-2 px-3">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/admin/roles">Settings</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Audit Logs</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-2 p-2 min-w-0">
        <div>
          <H2>Audit Logs</H2>
          <Body>Review system activity. Combine filters with AND or OR; date range always applies.</Body>
        </div>
        <AuditLogListClient
          logs={result.logs}
          total={result.total}
          totalPages={result.totalPages}
          currentPage={result.currentPage}
          actionTypes={AUDIT_ACTION_TYPES}
          entityTypes={AUDIT_ENTITY_TYPES}
          users={users.map((u) => ({ id: u.id, name: u.name, email: u.email }))}
          filters={{
            userId: raw.userId ?? '',
            actionType: raw.actionType ?? '',
            entityType: raw.entityType ?? '',
            entityId: raw.entityId ?? '',
            status: raw.status ?? '',
            dateFrom: raw.dateFrom ?? '',
            dateTo: raw.dateTo ?? '',
            mode: filters.mode,
          }}
        />
      </div>
    </>
  )
}
