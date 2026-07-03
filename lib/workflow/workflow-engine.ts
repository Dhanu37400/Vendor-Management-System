import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { getHierarchyData, type HierarchyRecord } from '@/lib/integrations/masterall/hierarchy-api'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import { APPROVAL_WORKFLOW_STATUS } from './approval-workflow-status'
import { APPROVAL_STEP_STATUS } from './approval-step-status'
import { enqueueVendorEvent } from '@/lib/integrations/outbox/outbox-service'
import {
  enqueueStepAssignedNotification,
  enqueueWorkflowOutcomeNotification,
} from '@/lib/integrations/email/notification-service'

type WorkflowStepDef = {
  stepNumber: number
  stepName: string
  approverRoleId: string
  escalationDays?: number
  assigneeType?: 'ROLE' | 'INITIATOR_SUPERIOR'
}

type ResolvedStep = {
  stepNumber: number
  stepName: string
  assignedToRoleId: string
  assignedToUserId?: string
  dueDate: Date | null
}

export async function initiateWorkflow(params: {
  entityType: 'VENDOR_REGISTRATION'
  entityId: string
  createdBy: string
}) {
  const workflowDef = await prisma.workflowDefinition.findFirst({
    where: { entityType: params.entityType, isActive: true }
  })

  if (!workflowDef) {
    throw new Error(`No active workflow definition found for ${params.entityType}`)
  }

  const steps = workflowDef.steps as WorkflowStepDef[]

  const needsSuperior = steps.some(s => s.assigneeType === 'INITIATOR_SUPERIOR')
  const initiator = needsSuperior
    ? await prisma.user.findUnique({
        where: { id: params.createdBy },
        select: { id: true, employeeId: true },
      })
    : null

  if (needsSuperior && !initiator) {
    throw new Error('Initiator user not found')
  }

  // The employee who referred this vendor (if any) must not approve their own referral.
  let referredByEmployeeId: string | null = null
  if (needsSuperior) {
    const vendor = await prisma.vendor.findUnique({
      where: { id: params.entityId },
      select: { profile: { select: { referredByEmployeeId: true } } },
    })
    referredByEmployeeId = vendor?.profile?.referredByEmployeeId ?? null
  }

  // Resolve an active superior for the given employee via the hierarchy API, auditing
  // and throwing on the failure modes (API error / missing or inactive superior).
  async function resolveActiveSuperior(employeeId: string, step: WorkflowStepDef): Promise<HierarchyRecord> {
    let hierarchy: HierarchyRecord
    try {
      hierarchy = await getHierarchyData(employeeId)
    } catch (error) {
      await logAudit({
        userId: params.createdBy,
        action: AuditAction.WorkflowInitiated,
        entityType: params.entityType,
        entityId: params.entityId,
        status: AuditStatus.Failure,
        metadata: {
          reason: 'hierarchy_api_error',
          stepNumber: step.stepNumber,
          employeeId,
          error: error instanceof Error ? error.message : String(error),
        },
      })
      throw error
    }

    if (!hierarchy.superiorId || !hierarchy.superiorActive) {
      await logAudit({
        userId: params.createdBy,
        action: AuditAction.WorkflowInitiated,
        entityType: params.entityType,
        entityId: params.entityId,
        status: AuditStatus.Failure,
        metadata: {
          reason: 'superior_inactive_or_missing',
          stepNumber: step.stepNumber,
          employeeId,
          superiorId: hierarchy.superiorId || null,
          superiorActive: hierarchy.superiorActive,
        },
      })
      throw new Error('Initiator has no active superior')
    }

    return hierarchy
  }

  const resolvedSteps: ResolvedStep[] = []
  const resolvedAssignees: Array<{
    stepNumber: number
    assignedToUserId?: string
    assignedToRoleId: string
    escalatedFromReferral?: boolean
  }> = []

  for (const step of steps) {
    const dueDate = step.escalationDays
      ? new Date(Date.now() + step.escalationDays * 24 * 60 * 60 * 1000)
      : null

    if (step.assigneeType === 'INITIATOR_SUPERIOR') {
      if (!initiator?.employeeId) {
        await logAudit({
          userId: params.createdBy,
          action: AuditAction.WorkflowInitiated,
          entityType: params.entityType,
          entityId: params.entityId,
          status: AuditStatus.Failure,
          metadata: { reason: 'initiator_missing_employee_id', stepNumber: step.stepNumber },
        })
        throw new Error('Initiator has no employeeId — cannot resolve superior')
      }

      let hierarchy = await resolveActiveSuperior(initiator.employeeId, step)

      // Conflict of interest: if the initiator's resolved superior is the very employee
      // who referred this vendor, that referrer cannot approve their own referral —
      // escalate one level by re-querying the hierarchy for the referrer's superior.
      let escalatedFromReferral = false
      if (referredByEmployeeId && hierarchy.superiorId === referredByEmployeeId) {
        hierarchy = await resolveActiveSuperior(hierarchy.superiorId, step)
        escalatedFromReferral = true
      }

      const superiorUser = await prisma.user.findUnique({
        where: { employeeId: hierarchy.superiorId },
        select: { id: true },
      })

      if (!superiorUser) {
        await logAudit({
          userId: params.createdBy,
          action: AuditAction.WorkflowInitiated,
          entityType: params.entityType,
          entityId: params.entityId,
          status: AuditStatus.Failure,
          metadata: {
            reason: 'superior_user_not_found',
            stepNumber: step.stepNumber,
            superiorEmployeeId: hierarchy.superiorId,
          },
        })
        throw new Error(`No local user mapped to superior employeeId=${hierarchy.superiorId}`)
      }

      resolvedSteps.push({
        stepNumber: step.stepNumber,
        stepName: step.stepName,
        assignedToRoleId: step.approverRoleId,
        assignedToUserId: superiorUser.id,
        dueDate,
      })
      resolvedAssignees.push({
        stepNumber: step.stepNumber,
        assignedToUserId: superiorUser.id,
        assignedToRoleId: step.approverRoleId,
        escalatedFromReferral,
      })
      continue
    }

    resolvedSteps.push({
      stepNumber: step.stepNumber,
      stepName: step.stepName,
      assignedToRoleId: step.approverRoleId,
      dueDate,
    })
    resolvedAssignees.push({
      stepNumber: step.stepNumber,
      assignedToRoleId: step.approverRoleId,
    })
  }

  const workflow = await prisma.$transaction(async (tx) => {
    const created = await tx.approvalWorkflow.create({
      data: {
        workflowDefinitionId: workflowDef.id,
        entityType: params.entityType,
        entityId: params.entityId,
        createdBy: params.createdBy,
        steps: {
          create: resolvedSteps.map(s => ({
            stepNumber: s.stepNumber,
            stepName: s.stepName,
            assignedToRoleId: s.assignedToRoleId,
            assignedToUserId: s.assignedToUserId,
            dueDate: s.dueDate,
          })),
        },
      },
      include: { steps: true, workflowDefinition: true },
    })

    if (params.entityType === 'VENDOR_REGISTRATION') {
      await tx.vendor.update({
        where: { id: params.entityId },
        data: { workflowStatus: APPROVAL_WORKFLOW_STATUS.IN_PROGRESS },
      })
    }

    // Notify the first approver that the request awaits their action — enqueued in the same
    // transaction as workflow creation so the notification can never be lost.
    const firstStep = created.steps.find(s => s.stepNumber === 1) ?? created.steps[0]
    if (firstStep) {
      await enqueueStepAssignedNotification(tx, {
        workflow: {
          id: created.id,
          entityType: created.entityType,
          entityId: created.entityId,
          createdBy: created.createdBy,
        },
        step: {
          stepName: firstStep.stepName,
          assignedToRoleId: firstStep.assignedToRoleId,
          assignedToUserId: firstStep.assignedToUserId,
        },
      })
    }

    return created
  })

  await logAudit({
    userId: params.createdBy,
    action: AuditAction.WorkflowInitiated,
    entityType: params.entityType,
    entityId: params.entityId,
    status: AuditStatus.Success,
    metadata: { workflowId: workflow.id, definitionId: workflowDef.id, resolvedAssignees },
  })

  return workflow
}

export async function approveStep(params: {
  workflowId: string
  stepId: string
  userId: string
  comments?: string
}) {
  const step = await prisma.approvalStep.findUnique({
    where: { id: params.stepId },
    include: { workflow: { include: { steps: true } } }
  })

  if (!step) throw new Error('Step not found')
  if (step.status !== APPROVAL_STEP_STATUS.PENDING) throw new Error('Step already processed')
  if (step.workflowId !== params.workflowId) throw new Error('Step does not belong to workflow')

  const wfCtx = {
    id: step.workflow.id,
    entityType: step.workflow.entityType,
    entityId: step.workflow.entityId,
    createdBy: step.workflow.createdBy,
  }

  // Approve the step and advance the workflow in one transaction, enqueuing the resulting
  // notification (next approver, or initiator-on-completion) atomically with the state change.
  const advanced = await prisma.$transaction(async (tx) => {
    await tx.approvalStep.update({
      where: { id: params.stepId },
      data: {
        status: APPROVAL_STEP_STATUS.APPROVED,
        decidedBy: params.userId,
        decidedAt: new Date(),
        comments: params.comments,
      },
    })

    // Project this step as approved over the steps loaded with the workflow.
    const steps = step.workflow.steps
      .map(s => (s.id === step.id ? { ...s, status: APPROVAL_STEP_STATUS.APPROVED } : s))
      .sort((a, b) => a.stepNumber - b.stepNumber)

    if (steps.every(s => s.status === APPROVAL_STEP_STATUS.APPROVED)) {
      await completeWorkflowTx(tx, wfCtx)
      return { completed: true }
    }

    const nextPending = steps.find(s => s.status === APPROVAL_STEP_STATUS.PENDING)
    if (nextPending) {
      await tx.approvalWorkflow.update({
        where: { id: wfCtx.id },
        data: { currentStepNumber: nextPending.stepNumber },
      })
      await enqueueStepAssignedNotification(tx, {
        workflow: wfCtx,
        step: {
          stepName: nextPending.stepName,
          assignedToRoleId: nextPending.assignedToRoleId,
          assignedToUserId: nextPending.assignedToUserId,
        },
      })
    }
    return { completed: false }
  })

  await logAudit({
    userId: params.userId,
    action: AuditAction.WorkflowStepApproved,
    entityType: AuditEntity.ApprovalStep,
    entityId: params.stepId,
    status: AuditStatus.Success,
    metadata: { workflowId: params.workflowId, stepNumber: step.stepNumber }
  })

  if (advanced.completed) {
    await logAudit({
      userId: wfCtx.createdBy,
      action: AuditAction.WorkflowCompleted,
      entityType: wfCtx.entityType,
      entityId: wfCtx.entityId,
      status: AuditStatus.Success,
      metadata: { workflowId: wfCtx.id }
    })
  }

  const updatedWorkflow = await prisma.approvalWorkflow.findUnique({
    where: { id: params.workflowId },
    include: { steps: { orderBy: { stepNumber: 'asc' } } }
  })

  const nextStep = updatedWorkflow?.steps.find(s => s.status === APPROVAL_STEP_STATUS.PENDING)

  return { workflow: updatedWorkflow!, nextStep }
}

export async function rejectStep(params: {
  workflowId: string
  stepId: string
  userId: string
  comments: string
}) {
  const step = await prisma.approvalStep.findUnique({
    where: { id: params.stepId }
  })

  if (!step) throw new Error('Step not found')
  if (step.status !== APPROVAL_STEP_STATUS.PENDING) throw new Error('Step already processed')

  // Reject the step, fail the workflow and the underlying entity, and notify the initiator
  // — all in one transaction so the rejection notification can never be lost.
  const workflow = await prisma.$transaction(async (tx) => {
    await tx.approvalStep.update({
      where: { id: params.stepId },
      data: {
        status: APPROVAL_STEP_STATUS.REJECTED,
        decidedBy: params.userId,
        decidedAt: new Date(),
        comments: params.comments,
      },
    })

    const wf = await tx.approvalWorkflow.update({
      where: { id: params.workflowId },
      data: {
        status: APPROVAL_WORKFLOW_STATUS.REJECTED,
        completedAt: new Date(),
      },
      include: { steps: true },
    })

    await tx.vendor.update({
      where: { id: wf.entityId },
      data: { status: VENDOR_STATUS.REJECTED, workflowStatus: APPROVAL_WORKFLOW_STATUS.REJECTED },
    })

    await enqueueWorkflowOutcomeNotification(tx, {
      workflow: {
        id: wf.id,
        entityType: wf.entityType,
        entityId: wf.entityId,
        createdBy: wf.createdBy,
      },
      type: 'WORKFLOW_REJECTED',
      comments: params.comments,
    })

    return wf
  })

  await logAudit({
    userId: params.userId,
    action: AuditAction.WorkflowStepRejected,
    entityType: AuditEntity.ApprovalStep,
    entityId: params.stepId,
    status: AuditStatus.Success,
    metadata: { workflowId: params.workflowId, reason: params.comments }
  })

  return workflow
}

export async function getPendingApprovals(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { roleId: true }
  })

  // A pending step belongs in this user's queue when either:
  //   - the step is user-assigned to THIS user, or
  //   - the step has no user assignment AND the user's role matches.
  // Role-only matches must NOT surface user-assigned steps to other role-holders.
  const orClauses: object[] = [{ assignedToUserId: userId }]
  if (user?.roleId) {
    orClauses.push({
      AND: [
        { assignedToUserId: null },
        { assignedToRoleId: user.roleId },
      ],
    })
  }

  const allPendingSteps = await prisma.approvalStep.findMany({
    where: {
      status: APPROVAL_STEP_STATUS.PENDING,
      OR: orClauses,
    },
    include: {
      workflow: {
        include: {
          workflowDefinition: true,
          steps: {
            orderBy: { stepNumber: 'asc' }
          }
        }
      },
      assignedToRole: true
    },
    orderBy: { createdAt: 'asc' }
  })

  return allPendingSteps.filter(step => {
    if (step.stepNumber === 1) return true

    const previousStep = step.workflow.steps.find(s => s.stepNumber === step.stepNumber - 1)
    return previousStep?.status === APPROVAL_STEP_STATUS.APPROVED
  })
}

export async function canApproveStep(userId: string, stepId: string) {
  const step = await prisma.approvalStep.findUnique({
    where: { id: stepId }
  })

  if (!step || step.status !== APPROVAL_STEP_STATUS.PENDING) return false

  // User-assigned steps are exclusive to that user — role match does not count.
  if (step.assignedToUserId) {
    return step.assignedToUserId === userId
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { roleId: true }
  })

  if (!user?.roleId) return false

  return step.assignedToRoleId === user.roleId
}

// Complete a workflow within the caller's transaction: mark it COMPLETED, activate the
// vendor, emit the vendor LOB outbox event, and notify the initiator — all atomic with the
// final step approval. The WorkflowCompleted audit is logged by the caller after commit.
async function completeWorkflowTx(
  tx: Prisma.TransactionClient,
  wf: { id: string; entityType: string; entityId: string; createdBy: string },
) {
  await tx.approvalWorkflow.update({
    where: { id: wf.id },
    data: {
      status: APPROVAL_WORKFLOW_STATUS.COMPLETED,
      completedAt: new Date(),
    },
  })

  // The real edit path (submitVendorUpdate) re-runs this same VENDOR_REGISTRATION
  // workflow, so completion covers both first onboarding and updates. Distinguish by
  // whether the vendor was ever approved before: the current workflow is already
  // COMPLETED at this point, so any *other* completed registration means this is an
  // update. Emit the vendor event to downstream LOB apps atomically with activation.
  const priorCompleted = await tx.approvalWorkflow.count({
    where: {
      entityType: 'VENDOR_REGISTRATION',
      entityId: wf.entityId,
      status: APPROVAL_WORKFLOW_STATUS.COMPLETED,
      id: { not: wf.id },
    },
  })
  const eventType = priorCompleted > 0 ? 'VENDOR_UPDATED' : 'VENDOR_CREATED'

  await tx.vendor.update({
    where: { id: wf.entityId },
    data: { status: VENDOR_STATUS.ACTIVE, workflowStatus: APPROVAL_WORKFLOW_STATUS.COMPLETED },
  })
  await enqueueVendorEvent(eventType, wf.entityId, { userId: wf.createdBy }, tx)

  // Notify the initiator that their request is fully approved.
  await enqueueWorkflowOutcomeNotification(tx, { workflow: wf, type: 'WORKFLOW_COMPLETED' })
}
