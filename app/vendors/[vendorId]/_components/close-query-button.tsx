'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Check, Loader2 } from 'lucide-react'
import { closeQuery } from '@/app/_actions/queries'

interface CloseQueryButtonProps {
  queryId: string
}

export function CloseQueryButton({ queryId }: CloseQueryButtonProps) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleClose = () => {
    setError(null)
    startTransition(async () => {
      const res = await closeQuery({ queryId })
      if (!res.ok) {
        setError(res.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={handleClose}
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Closing…
          </>
        ) : (
          <>
            <Check className="mr-2 h-4 w-4" />
            Close Query
          </>
        )}
      </Button>
      {error && <span className="text-xs text-kotak-red">{error}</span>}
    </div>
  )
}
