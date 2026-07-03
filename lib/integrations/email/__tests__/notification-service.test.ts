import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/db', () => ({ prisma: {} }))

vi.mock('@/lib/repositories/notification.repository', () => ({
  notificationRepository: { createMany: vi.fn() },
}))

import { notificationRepository } from '@/lib/repositories/notification.repository'
import {
  enqueueStepAssignedNotification,
  enqueueWorkflowOutcomeNotification,
} from '@/lib/integrations/email/notification-service'

const repo = notificationRepository as unknown as { createMany: ReturnType<typeof vi.fn> }

// Build a fake transaction client whose model methods are vi.fns.
function makeTx() {
  return {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    role: { findUnique: vi.fn() },
    vendor: { findUnique: vi.fn() },
    invoice: { findUnique: vi.fn() },
    changeRequest: { findUnique: vi.fn() },
  }
}

const workflow = {
  id: 'wf_1',
  entityType: 'VENDOR_REGISTRATION',
  entityId: 'vendor_1',
  createdBy: 'initiator_1',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('enqueueStepAssignedNotification', () => {
  it('emails the assigned user for a user-based step', async () => {
    const tx = makeTx()
    tx.user.findUnique.mockResolvedValue({ email: 'superior@example.com' })
    tx.vendor.findUnique.mockResolvedValue({ businessName: 'Acme Corp' })

    await enqueueStepAssignedNotification(tx as never, {
      workflow,
      step: { stepName: 'Reporting Manager Approval', assignedToRoleId: 'role_1', assignedToUserId: 'user_9' },
    })

    expect(repo.createMany).toHaveBeenCalledTimes(1)
    const [rows] = repo.createMany.mock.calls[0]
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      type: 'STEP_ASSIGNED',
      recipient: 'superior@example.com',
      entityId: 'vendor_1',
      workflowId: 'wf_1',
    })
    expect(rows[0].subject).toContain('Acme Corp')
  })

  it('emails the role group alias for a role-based step when configured', async () => {
    const tx = makeTx()
    tx.role.findUnique.mockResolvedValue({ groupAliasEmail: 'accounts-team@example.com' })
    tx.vendor.findUnique.mockResolvedValue({ businessName: 'Acme Corp' })

    await enqueueStepAssignedNotification(tx as never, {
      workflow,
      step: { stepName: 'Accounts Team Approval', assignedToRoleId: 'role_2', assignedToUserId: null },
    })

    const [rows] = repo.createMany.mock.calls[0]
    expect(rows).toHaveLength(1)
    expect(rows[0].recipient).toBe('accounts-team@example.com')
    expect(tx.user.findMany).not.toHaveBeenCalled()
  })

  it('falls back to all active role members when no alias is configured', async () => {
    const tx = makeTx()
    tx.role.findUnique.mockResolvedValue({ groupAliasEmail: null })
    tx.user.findMany.mockResolvedValue([
      { email: 'a@example.com' },
      { email: 'b@example.com' },
    ])
    tx.vendor.findUnique.mockResolvedValue({ businessName: 'Acme Corp' })

    await enqueueStepAssignedNotification(tx as never, {
      workflow,
      step: { stepName: 'Accounts Team Approval', assignedToRoleId: 'role_2', assignedToUserId: null },
    })

    expect(tx.user.findMany).toHaveBeenCalledWith({
      where: { roleId: 'role_2', isActive: true },
      select: { email: true },
    })
    const [rows] = repo.createMany.mock.calls[0]
    expect(rows.map((r: { recipient: string }) => r.recipient)).toEqual([
      'a@example.com',
      'b@example.com',
    ])
  })

  it('enqueues nothing when there are no recipients', async () => {
    const tx = makeTx()
    tx.role.findUnique.mockResolvedValue({ groupAliasEmail: null })
    tx.user.findMany.mockResolvedValue([])

    await enqueueStepAssignedNotification(tx as never, {
      workflow,
      step: { stepName: 'Accounts Team Approval', assignedToRoleId: 'role_2', assignedToUserId: null },
    })

    expect(repo.createMany).not.toHaveBeenCalled()
  })
})

describe('enqueueWorkflowOutcomeNotification', () => {
  it('emails the initiator on completion', async () => {
    const tx = makeTx()
    tx.user.findUnique.mockResolvedValue({ email: 'initiator@example.com' })
    tx.vendor.findUnique.mockResolvedValue({ businessName: 'Acme Corp' })

    await enqueueWorkflowOutcomeNotification(tx as never, { workflow, type: 'WORKFLOW_COMPLETED' })

    const [rows] = repo.createMany.mock.calls[0]
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ type: 'WORKFLOW_COMPLETED', recipient: 'initiator@example.com' })
    expect(rows[0].subject.toLowerCase()).toContain('approved')
  })

  it('includes the rejection comments in the body on rejection', async () => {
    const tx = makeTx()
    tx.user.findUnique.mockResolvedValue({ email: 'initiator@example.com' })
    tx.vendor.findUnique.mockResolvedValue({ businessName: 'Acme Corp' })

    await enqueueWorkflowOutcomeNotification(tx as never, {
      workflow,
      type: 'WORKFLOW_REJECTED',
      comments: 'Missing PAN proof',
    })

    const [rows] = repo.createMany.mock.calls[0]
    expect(rows[0].type).toBe('WORKFLOW_REJECTED')
    expect(rows[0].textBody).toContain('Missing PAN proof')
    expect(rows[0].htmlBody).toContain('Missing PAN proof')
  })

  it('enqueues nothing when the initiator has no email', async () => {
    const tx = makeTx()
    tx.user.findUnique.mockResolvedValue(null)

    await enqueueWorkflowOutcomeNotification(tx as never, { workflow, type: 'WORKFLOW_COMPLETED' })

    expect(repo.createMany).not.toHaveBeenCalled()
  })
})
