'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { AlertCircle, Loader2 } from 'lucide-react'
import { replyToQuery } from '@/app/_actions/queries'

interface ReplyToQueryFormProps {
  queryId: string
}

export function ReplyToQueryForm({ queryId }: ReplyToQueryFormProps) {
  const router = useRouter()
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await replyToQuery({ queryId, body })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setBody('')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <Label htmlFor={`reply-${queryId}`} className="text-sm">
        Reply
      </Label>
      <Textarea
        id={`reply-${queryId}`}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Type your reply…"
        rows={3}
        maxLength={4000}
        required
      />
      {error && (
        <div className="flex items-center gap-2 text-sm text-kotak-red">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isPending || body.trim().length === 0}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending…
            </>
          ) : (
            'Send Reply'
          )}
        </Button>
      </div>
    </form>
  )
}
