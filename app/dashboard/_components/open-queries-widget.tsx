import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { MessageSquare } from 'lucide-react'
import { getOpenQueriesForUser } from '@/app/_actions/queries'
import { hasPermissionFromSession } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import type { Session } from 'next-auth'

interface OpenQueriesWidgetProps {
  session: Session | null
}

export async function OpenQueriesWidget({ session }: OpenQueriesWidgetProps) {
  if (!session?.user?.id) return null
  if (!hasPermissionFromSession(session, PERMISSIONS.QUERIES_READ)) return null

  const queries = await getOpenQueriesForUser(session.user.id)
  if (queries.length === 0) return null

  return (
    <div className="bg-white border border-[rgba(0,0,0,0.08)] rounded-[18px] p-4 mt-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-[15px] font-semibold text-kotak-black m-0">Open Queries</h4>
        <Badge className="bg-amber-100 text-amber-800">{queries.length}</Badge>
      </div>
      <div>
        {queries.map((q, index) => {
          const awaitingMe = q.raisedToId === session.user.id && q.status === 'OPEN'
          const role = awaitingMe ? 'Awaiting your reply' : 'Awaiting your review'
          return (
            <Link
              key={q.id}
              href={`/vendors/${q.vendor.id}?tab=queries`}
              className={`grid grid-cols-[1fr_auto] gap-2 py-3 text-[13px] items-start cursor-pointer hover:bg-kotak-grey3 -mx-4 px-4 rounded-lg transition-colors ${
                index !== queries.length - 1 ? 'border-b border-[rgba(0,0,0,0.06)]' : ''
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-kotak-grey1" />
                  <strong className="truncate text-kotak-black">{q.subject}</strong>
                </div>
                <div className="text-kotak-grey1 text-[11px] truncate">
                  {q.vendor.businessName} · {q.category}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge
                  className={
                    q.status === 'OPEN'
                      ? 'bg-amber-100 text-amber-800 text-[10px]'
                      : 'bg-blue-100 text-blue-800 text-[10px]'
                  }
                >
                  {q.status}
                </Badge>
                <span className="text-[11px] text-kotak-blue font-medium">{role}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
