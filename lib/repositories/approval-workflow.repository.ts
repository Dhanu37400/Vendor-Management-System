import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'

const workflowDetailInclude = {
  steps: {
    include: {
      assignedToRole: true,
      assignedToUser: { select: { name: true, email: true } },
      decider: true,
    },
    orderBy: { stepNumber: 'asc' },
  },
  workflowDefinition: true,
} satisfies Prisma.ApprovalWorkflowInclude

export type ApprovalWorkflowDetail = Prisma.ApprovalWorkflowGetPayload<{
  include: typeof workflowDetailInclude
}>

export const approvalWorkflowRepository = {
  findManyByEntity: (args: { entityType: string; entityId: string }) =>
    prisma.approvalWorkflow.findMany({
      where: { entityType: args.entityType, entityId: args.entityId },
      include: workflowDetailInclude,
      orderBy: { startedAt: 'desc' },
    }),
}
