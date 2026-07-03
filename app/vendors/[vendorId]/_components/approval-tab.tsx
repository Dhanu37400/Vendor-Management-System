'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Check, X, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ApprovalActions } from './approval-actions'
import { APPROVAL_STEP_STATUS } from '@/lib/workflow/approval-step-status'

interface ApprovalStep {
  id: string
  stepNumber: number
  stepName: string
  status: string
  comments: string | null
  decidedAt: Date | null
  decidedBy: string | null
  assignedToRoleId: string
  assignedToUserId: string | null
  assignedToRole: {
    name: string
  }
  assignedToUser: {
    name: string | null
    email: string
  } | null
  decider: {
    name: string | null
  } | null
}

interface Workflow {
  id: string
  status: string
  currentStepNumber: number
  startedAt: Date
  steps: ApprovalStep[]
}

interface ApprovalTabProps {
  workflows: Workflow[]
  currentUserId: string
  currentUserRoleId: string | null
}

export function ApprovalTab({ workflows, currentUserId, currentUserRoleId }: ApprovalTabProps) {
  if (workflows.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">
            No approval workflow found for this vendor
          </p>
        </CardContent>
      </Card>
    )
  }

  const total = workflows.length

  return (
    <div className="space-y-4">
      {workflows.map((workflow, index) => {
        const chronologicalPosition = total - index
        const label =
          chronologicalPosition === 1
            ? 'Registration Approval'
            : `Update Approval #${chronologicalPosition - 1}`
        return (
          <WorkflowCard
            key={workflow.id}
            workflow={workflow}
            label={label}
            currentUserId={currentUserId}
            currentUserRoleId={currentUserRoleId}
          />
        )
      })}
    </div>
  )
}

function WorkflowCard({
  workflow,
  label,
  currentUserId,
  currentUserRoleId,
}: {
  workflow: Workflow
  label: string
  currentUserId: string
  currentUserRoleId: string | null
}) {
  const currentStep = workflow.steps.find(
    s => s.stepNumber === workflow.currentStepNumber && s.status === APPROVAL_STEP_STATUS.PENDING
  )

  const canApprove = !!(
    currentStep &&
    (currentStep.assignedToUserId
      ? currentStep.assignedToUserId === currentUserId
      : currentUserRoleId && currentStep.assignedToRoleId === currentUserRoleId)
  )

  const statusColors = {
    IN_PROGRESS: 'bg-yellow-100 text-yellow-800',
    COMPLETED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800'
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{label}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Started {new Date(workflow.startedAt).toLocaleString()}
            </p>
          </div>
          <Badge className={statusColors[workflow.status as keyof typeof statusColors] || 'bg-gray-100 text-gray-800'}>
            {workflow.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {workflow.steps.map((step, index) => (
            <div key={step.id} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                  step.status === APPROVAL_STEP_STATUS.APPROVED && "bg-green-500 text-white",
                  step.status === APPROVAL_STEP_STATUS.REJECTED && "bg-red-500 text-white",
                  step.status === APPROVAL_STEP_STATUS.PENDING && "bg-yellow-500 text-white"
                )}>
                  {step.status === APPROVAL_STEP_STATUS.APPROVED && <Check className="w-5 h-5" />}
                  {step.status === APPROVAL_STEP_STATUS.REJECTED && <X className="w-5 h-5" />}
                  {step.status === APPROVAL_STEP_STATUS.PENDING && <Clock className="w-5 h-5" />}
                </div>
                {index < workflow.steps.length - 1 && (
                  <div className="w-0.5 h-16 bg-gray-300 my-1" />
                )}
              </div>

              <div className="flex-1 pb-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-base">{step.stepName}</h4>
                    <p className="text-sm text-muted-foreground">
                      {step.assignedToUser?.name || step.assignedToUser?.email || step.assignedToRole.name}
                    </p>
                  </div>
                  <Badge variant={
                    step.status === APPROVAL_STEP_STATUS.APPROVED ? 'default' :
                    step.status === APPROVAL_STEP_STATUS.REJECTED ? 'outline' :
                    'secondary'
                  }>
                    {step.status}
                  </Badge>
                </div>

                {step.decidedBy && step.decider && (
                  <div className="mt-3 p-3 bg-muted rounded-md text-sm space-y-1">
                    <p><span className="font-medium">Decided by:</span> {step.decider.name}</p>
                    <p><span className="font-medium">Date:</span> {new Date(step.decidedAt!).toLocaleString()}</p>
                    {step.comments && (
                      <p><span className="font-medium">Comments:</span> {step.comments}</p>
                    )}
                  </div>
                )}

                {step.status === APPROVAL_STEP_STATUS.PENDING && currentStep?.id === step.id && (
                  <ApprovalActions
                    workflowId={workflow.id}
                    stepId={step.id}
                    canApprove={!!canApprove}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
