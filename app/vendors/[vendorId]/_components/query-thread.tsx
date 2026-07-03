'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { VendorQueriesData } from '@/app/_actions/queries'
import { ReplyToQueryForm } from './reply-to-query-form'
import { CloseQueryButton } from './close-query-button'
import { ReopenQueryDialog } from './reopen-query-dialog'

type Query = VendorQueriesData[number]

interface QueryThreadProps {
  query: Query
  currentUserId: string
  canReply: boolean
  canClose: boolean
  canReopen: boolean
}

const STATUS_COLOURS: Record<string, string> = {
  OPEN: 'bg-amber-100 text-amber-800',
  RESPONDED: 'bg-blue-100 text-blue-800',
  CLOSED: 'bg-green-100 text-green-800',
}

const PRIORITY_COLOURS: Record<string, string> = {
  HIGH: 'bg-red-100 text-red-800',
  NORMAL: 'bg-gray-100 text-gray-800',
  LOW: 'bg-gray-100 text-gray-600',
}

const MESSAGE_BADGE: Record<string, { label: string; cls: string }> = {
  INITIAL: { label: 'Initial', cls: 'bg-amber-50 text-amber-700' },
  REPLY: { label: 'Reply', cls: 'bg-blue-50 text-blue-700' },
  REOPEN: { label: 'Reopen', cls: 'bg-purple-50 text-purple-700' },
}

function formatDateTime(d: Date | string) {
  return new Date(d).toLocaleString()
}

export function QueryThread({
  query,
  currentUserId,
  canReply,
  canClose,
  canReopen,
}: QueryThreadProps) {
  const isCreator = query.createdBy === currentUserId
  const isRecipient = query.raisedToId === currentUserId
  const isParty = isCreator || isRecipient

  const showReplyForm =
    canReply && isParty && query.status !== 'CLOSED'
  const showCloseButton = canClose && isCreator && query.status !== 'CLOSED'
  const showReopenButton = canReopen && isCreator && query.status === 'RESPONDED'

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h4 className="text-base font-semibold text-kotak-black">{query.subject}</h4>
            <div className="flex flex-wrap gap-2 text-xs text-kotak-grey1">
              <span>
                Raised by <strong>{query.creator.name ?? query.creator.email}</strong>
              </span>
              <span>•</span>
              <span>
                To <strong>{query.raisedTo.name ?? query.raisedTo.email}</strong>
              </span>
              <span>•</span>
              <span>{formatDateTime(query.createdAt)}</span>
              {query.fieldRef && (
                <>
                  <span>•</span>
                  <span>
                    Field: <code className="text-kotak-blue">{query.fieldRef}</code>
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className={cn(STATUS_COLOURS[query.status] ?? 'bg-gray-100 text-gray-800')}>
              {query.status}
            </Badge>
            <Badge variant="outline">{query.category}</Badge>
            <Badge className={cn(PRIORITY_COLOURS[query.priority] ?? 'bg-gray-100 text-gray-800')}>
              {query.priority}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-3">
          {query.messages.map((m) => {
            const badge = MESSAGE_BADGE[m.messageType] ?? MESSAGE_BADGE.REPLY
            return (
              <div key={m.id} className="rounded-md border bg-kotak-grey3 p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <strong className="text-kotak-black">
                    {m.author.name ?? m.author.email}
                  </strong>
                  <Badge className={cn('text-[10px]', badge.cls)}>{badge.label}</Badge>
                  <span className="text-kotak-grey1">{formatDateTime(m.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-kotak-black">{m.body}</p>
              </div>
            )
          })}
        </div>

        {query.status === 'CLOSED' && query.closer && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            Closed by <strong>{query.closer.name ?? query.closer.email}</strong>
            {query.closedAt && <> on {formatDateTime(query.closedAt)}</>}
          </div>
        )}

        {(showReplyForm || showCloseButton || showReopenButton) && (
          <div className="space-y-3 border-t pt-3">
            {showReplyForm && <ReplyToQueryForm queryId={query.id} />}
            <div className="flex flex-wrap gap-2">
              {showCloseButton && <CloseQueryButton queryId={query.id} />}
              {showReopenButton && <ReopenQueryDialog queryId={query.id} />}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
