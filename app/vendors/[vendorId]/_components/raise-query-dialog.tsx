'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AlertCircle, Loader2, MessageSquarePlus } from 'lucide-react'
import { createQuery } from '@/app/_actions/queries'
import {
  QUERY_CATEGORIES,
  QUERY_PRIORITIES,
  type QueryCategory,
  type QueryPriority,
} from '@/lib/validations/query'

interface RaiseQueryDialogProps {
  vendorId: string
}

export function RaiseQueryDialog({ vendorId }: RaiseQueryDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState<QueryCategory>('OTHER')
  const [fieldRef, setFieldRef] = useState('')
  const [body, setBody] = useState('')
  const [priority, setPriority] = useState<QueryPriority>('NORMAL')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const reset = () => {
    setSubject('')
    setCategory('OTHER')
    setFieldRef('')
    setBody('')
    setPriority('NORMAL')
    setError(null)
  }

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) reset()
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await createQuery({
        vendorId,
        subject,
        category,
        fieldRef: fieldRef || undefined,
        body,
        priority,
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      reset()
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button type="button" onClick={() => setOpen(true)}>
        <MessageSquarePlus className="mr-2 h-4 w-4" />
        Raise New Query
      </Button>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Raise a clarification query</DialogTitle>
            <DialogDescription>
              The vendor&apos;s initiator will be notified on their dashboard and can reply
              through this thread.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-4 text-sm">
            <div className="space-y-2">
              <Label htmlFor="query-subject">Subject *</Label>
              <Input
                id="query-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Bank account name mismatch"
                required
                maxLength={160}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="query-category">Category *</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as QueryCategory)}
                >
                  <SelectTrigger id="query-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {QUERY_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="query-priority">Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => setPriority(v as QueryPriority)}
                >
                  <SelectTrigger id="query-priority">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {QUERY_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="query-fieldref">Field reference (optional)</Label>
              <Input
                id="query-fieldref"
                value={fieldRef}
                onChange={(e) => setFieldRef(e.target.value)}
                placeholder="e.g. bankAccounts[0].ifscCode"
                maxLength={120}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="query-body">Question *</Label>
              <Textarea
                id="query-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Describe the clarification you need from the initiator…"
                rows={5}
                required
                maxLength={4000}
              />
              <p className="text-xs text-kotak-grey1">{body.length}/4000</p>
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
            <Button type="submit" disabled={isPending || !subject || body.length < 10}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending…
                </>
              ) : (
                'Send Query'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
