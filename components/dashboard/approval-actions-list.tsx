'use client'

import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'

interface ApprovalActionsListProps {
  approvals: Array<{
    id: string
    stepName: string
    createdAt: Date
    dueDate: Date | null
    workflow: {
      entityType: string
      entityId: string
      workflowDefinition: {
        name: string
      }
    }
    assignedToRole: {
      name: string
    }
  }>
}

function getApprovalRoute(entityType: string, entityId: string): string {
  switch (entityType) {
    case 'VENDOR_REGISTRATION':
      return `/vendors/${entityId}?tab=approvals`
    default:
      return '/dashboard'
  }
}

function getStatusVariant(stepName: string): 'red' | 'blue' | 'green' | 'grey' {
  if (stepName.toLowerCase().includes('clarification')) return 'red'
  if (stepName.toLowerCase().includes('review')) return 'blue'
  if (stepName.toLowerCase().includes('ready') || stepName.toLowerCase().includes('approved')) return 'green'
  return 'grey'
}

export function ApprovalActionsList({ approvals }: ApprovalActionsListProps) {
  const router = useRouter()
  
  const handleApprovalClick = (entityType: string, entityId: string) => {
    router.push(getApprovalRoute(entityType, entityId))
  }
  
  return (
    <div className="bg-white border border-[rgba(0,0,0,0.08)] rounded-[18px] p-4">
      <h4 className="text-[15px] font-semibold text-kotak-black m-0 mb-3">Requests Requiring Action</h4>
      {approvals.length === 0 ? (
        <p className="text-[13px] text-kotak-grey1">No pending approvals</p>
      ) : (
        <div>
          {approvals.map((approval, index) => {
            const variant = getStatusVariant(approval.stepName)
            return (
              <div
                key={approval.id}
                className={`grid grid-cols-[1.5fr_0.7fr_0.7fr_0.8fr] gap-2.5 py-3 text-[13px] items-center cursor-pointer hover:bg-kotak-grey3 -mx-4 px-4 rounded-lg transition-colors ${
                  index !== approvals.length - 1 ? 'border-b border-[rgba(0,0,0,0.06)]' : ''
                }`}
                onClick={() => handleApprovalClick(
                  approval.workflow.entityType,
                  approval.workflow.entityId
                )}
              >
                <strong className="text-kotak-black">{approval.workflow.workflowDefinition.name}</strong>
                <Badge 
                  className={`
                    inline-block px-2 py-1 rounded-full text-[11px] font-bold w-fit
                    ${variant === 'red' ? 'bg-[rgba(255,0,0,0.11)] text-kotak-red5' : ''}
                    ${variant === 'blue' ? 'bg-[rgba(0,51,102,0.1)] text-kotak-blue' : ''}
                    ${variant === 'green' ? 'bg-[rgba(193,205,35,0.22)] text-[#5d6800]' : ''}
                    ${variant === 'grey' ? 'bg-[rgba(17,17,17,0.06)] text-[#53565a]' : ''}
                  `}
                >
                  {approval.stepName}
                </Badge>
                <span className="text-kotak-grey1">{approval.assignedToRole.name}</span>
                <span className="text-kotak-blue font-medium">Open</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
