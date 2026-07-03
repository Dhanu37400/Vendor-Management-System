import { Card, CardContent } from '@/components/ui/card'
import { MessageSquare } from 'lucide-react'
import { getVendorQueries, type VendorQueriesData } from '@/app/_actions/queries'
import { hasPermissionFromSession } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { RaiseQueryDialog } from './raise-query-dialog'
import { QueryThread } from './query-thread'
import type { Session } from 'next-auth'

interface QueryManagementTabProps {
  vendorId: string
  session: Session | null
}

export async function QueryManagementTab({ vendorId, session }: QueryManagementTabProps) {
  const canCreate = hasPermissionFromSession(session, PERMISSIONS.QUERIES_CREATE)
  const canReply = hasPermissionFromSession(session, PERMISSIONS.QUERIES_REPLY)
  const canClose = hasPermissionFromSession(session, PERMISSIONS.QUERIES_CLOSE)
  const canReopen = hasPermissionFromSession(session, PERMISSIONS.QUERIES_REOPEN)

  const queries: VendorQueriesData = await getVendorQueries(vendorId)
  const currentUserId = session?.user?.id ?? ''

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-kotak-black">Clarification Queries</h3>
          <p className="text-sm text-kotak-grey1">
            Discussion threads between internal control and the vendor initiator.
          </p>
        </div>
        {canCreate && <RaiseQueryDialog vendorId={vendorId} />}
      </div>

      {queries.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <MessageSquare className="mx-auto mb-3 h-10 w-10 text-kotak-grey1" />
            <p className="font-medium text-kotak-black">No queries raised yet</p>
            <p className="text-sm text-kotak-grey1">
              {canCreate
                ? 'Click "Raise New Query" to ask the initiator for clarification.'
                : 'When a reviewer raises a clarification, it will appear here.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {queries.map((query) => (
            <QueryThread
              key={query.id}
              query={query}
              currentUserId={currentUserId}
              canReply={canReply}
              canClose={canClose}
              canReopen={canReopen}
            />
          ))}
        </div>
      )}
    </div>
  )
}
