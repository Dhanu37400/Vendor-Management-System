'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

interface ApprovalActionsProps {
  workflowId: string
  stepId: string
  canApprove: boolean
}

export function ApprovalActions({ workflowId, stepId, canApprove }: ApprovalActionsProps) {
  const router = useRouter()
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const [comments, setComments] = useState('')
  const [error, setError] = useState('')

  async function handleApprove() {
    setIsApproving(true)
    setError('')
    
    try {
      const response = await fetch(`/api/workflows/${workflowId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stepId, comments })
      })

      if (!response.ok) {
        const data = await response.json()
        setError(data.error || 'Approval failed')
        return
      }

      router.refresh()
    } catch (err) {
      setError('Network error. Please try again.')
    } finally {
      setIsApproving(false)
    }
  }

  async function handleReject() {
    if (!comments.trim()) {
      setError('Comments are required for rejection')
      return
    }

    setIsRejecting(true)
    setError('')

    try {
      const response = await fetch(`/api/workflows/${workflowId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stepId, comments })
      })

      if (!response.ok) {
        const data = await response.json()
        setError(data.error || 'Rejection failed')
        return
      }

      router.refresh()
    } catch (err) {
      setError('Network error. Please try again.')
    } finally {
      setIsRejecting(false)
    }
  }

  if (!canApprove) return null

  return (
    <div className="space-y-4 border-t pt-4">
      <div>
        <label className="text-sm font-medium mb-2 block">
          Comments {isRejecting && <span className="text-red-500">*</span>}
        </label>
        <Textarea
          placeholder="Add your comments here..."
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          rows={3}
        />
      </div>
      
      {error && (
        <p className="text-sm text-red-500">{error}</p>
      )}

      <div className="flex gap-2">
        <Button
          onClick={handleApprove}
          disabled={isApproving || isRejecting}
        >
          {isApproving ? 'Approving...' : 'Approve'}
        </Button>
        <Button
          onClick={handleReject}
          variant="destructive"
          disabled={isApproving || isRejecting}
        >
          {isRejecting ? 'Rejecting...' : 'Reject'}
        </Button>
      </div>
    </div>
  )
}
