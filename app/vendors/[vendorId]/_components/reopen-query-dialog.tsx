'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react'
import { reopenQuery } from '@/app/_actions/queries'

interface ReopenQueryDialogProps {
  queryId: string
}

export function ReopenQueryDialog({ queryId }: ReopenQueryDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setBody('')
      setError(null)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await reopenQuery({ queryId, body })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setBody('')
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <RotateCcw className="mr-2 h-4 w-4" />
        Ask for more info
      </Button>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Ask the initiator for more information</DialogTitle>
            <DialogDescription>
              Adds a follow-up message to the thread and reopens the query (status returns
              to OPEN).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-4">
            <div className="space-y-2">
              <Label htmlFor="reopen-body">What additional information is needed? *</Label>
              <Textarea
                id="reopen-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Describe what is still missing or unclear…"
                rows={4}
                maxLength={4000}
                required
              />
              <p className="text-xs text-kotak-grey1">{body.length}/4000 (min 10)</p>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-md bg-kotak-red/10 p-3 text-kotak-red">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || body.length < 10}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending…
                </>
              ) : (
                'Reopen Query'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
