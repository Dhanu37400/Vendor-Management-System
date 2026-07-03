import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/db', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prisma: any = {
    workflowDefinition: { findFirst: vi.fn() },
    user: { findUnique: vi.fn() },
    vendor: { findUnique: vi.fn(), update: vi.fn() },
    approvalWorkflow: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  }
  // Interactive transactions run the callback with the same mock as the tx client.
  prisma.$transaction = vi.fn(async (cb: (tx: typeof prisma) => unknown) => cb(prisma))
  return { prisma }
})

vi.mock('@/lib/audit', () => ({
  logAudit: vi.fn(),
}))

vi.mock('@/lib/integrations/masterall/hierarchy-api', () => ({
  getHierarchyData: vi.fn(),
}))

import { prisma } from '@/lib/db'
import { logAudit } from '@/lib/audit'
import { getHierarchyData } from '@/lib/integrations/masterall/hierarchy-api'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'

const mockedPrisma = prisma as unknown as {
  workflowDefinition: { findFirst: ReturnType<typeof vi.fn> }
  user: { findUnique: ReturnType<typeof vi.fn> }
  vendor: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> }
  approvalWorkflow: { create: ReturnType<typeof vi.fn> }
}
const mockedAudit = logAudit as unknown as ReturnType<typeof vi.fn>
const mockedHierarchy = getHierarchyData as unknown as ReturnType<typeof vi.fn>

function vendorRegDef(stepOneAssignee: 'ROLE' | 'INITIATOR_SUPERIOR' = 'INITIATOR_SUPERIOR') {
  return {
    id: 'wd_vendor',
    entityType: 'VENDOR_REGISTRATION',
    isActive: true,
    steps: [
      {
        stepNumber: 1,
        stepName: 'Reporting Manager Approval',
        approverRoleId: 'role_branch_mgr',
        escalationDays: 2,
        assigneeType: stepOneAssignee,
      },
      {
        stepNumber: 2,
        stepName: 'Procurement Manager Approval',
        approverRoleId: 'role_proc_mgr',
        escalationDays: 3,
      },
    ],
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockedAudit.mockResolvedValue(undefined)
  // Default: vendor has no referring employee, so no referral escalation.
  mockedPrisma.vendor.findUnique.mockResolvedValue({ profile: { referredByEmployeeId: null } })
  mockedPrisma.vendor.update.mockResolvedValue({})
})

describe('initiateWorkflow — VENDOR_REGISTRATION with INITIATOR_SUPERIOR step 1', () => {
  it('writes assignedToUserId for step 1 and leaves step 2 role-only', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    mockedPrisma.user.findUnique
      .mockResolvedValueOnce({ id: 'u_initiator', employeeId: '159' }) // initiator
      .mockResolvedValueOnce({ id: 'u_superior' }) // local superior lookup
    mockedHierarchy.mockResolvedValue({
      employeeId: '159',
      employeeName: 'A',
      employeeEmail: 'a@b.in',
      employeeActive: true,
      superiorId: '184',
      superiorName: 'K',
      superiorEmail: 'k@b.in',
      superiorActive: true,
    })
    mockedPrisma.approvalWorkflow.create.mockResolvedValue({
      id: 'wf_1',
      steps: [],
      workflowDefinition: vendorRegDef(),
    })

    await initiateWorkflow({
      entityType: 'VENDOR_REGISTRATION',
      entityId: 'v_1',
      createdBy: 'u_initiator',
    })

    const createCall = mockedPrisma.approvalWorkflow.create.mock.calls[0][0]
    const createdSteps = createCall.data.steps.create
    expect(createdSteps).toHaveLength(2)
    expect(createdSteps[0]).toMatchObject({
      stepNumber: 1,
      stepName: 'Reporting Manager Approval',
      assignedToRoleId: 'role_branch_mgr',
      assignedToUserId: 'u_superior',
    })
    expect(createdSteps[1]).toMatchObject({
      stepNumber: 2,
      assignedToRoleId: 'role_proc_mgr',
    })
    expect(createdSteps[1].assignedToUserId).toBeUndefined()

    expect(mockedAudit).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Success', action: 'WORKFLOW_INITIATED' })
    )
  })

  it('throws + logs Failure when initiator has no employeeId', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    mockedPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u_initiator', employeeId: null })

    await expect(
      initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: 'v_1',
        createdBy: 'u_initiator',
      })
    ).rejects.toThrow(/no employeeId/)

    expect(mockedPrisma.approvalWorkflow.create).not.toHaveBeenCalled()
    expect(mockedAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Failure',
        metadata: expect.objectContaining({ reason: 'initiator_missing_employee_id' }),
      })
    )
  })

  it('throws + logs Failure when hierarchy API errors out', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    mockedPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u_initiator', employeeId: '159' })
    mockedHierarchy.mockRejectedValue(new Error('boom'))

    await expect(
      initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: 'v_1',
        createdBy: 'u_initiator',
      })
    ).rejects.toThrow(/boom/)

    expect(mockedAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Failure',
        metadata: expect.objectContaining({ reason: 'hierarchy_api_error' }),
      })
    )
  })

  it('throws + logs Failure when superior is inactive', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    mockedPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u_initiator', employeeId: '184' })
    mockedHierarchy.mockResolvedValue({
      employeeId: '184',
      employeeName: 'K',
      employeeEmail: 'k@b.in',
      employeeActive: true,
      superiorId: '999',
      superiorName: 'Z',
      superiorEmail: 'z@b.in',
      superiorActive: false,
    })

    await expect(
      initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: 'v_1',
        createdBy: 'u_initiator',
      })
    ).rejects.toThrow(/no active superior/)

    expect(mockedAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Failure',
        metadata: expect.objectContaining({ reason: 'superior_inactive_or_missing' }),
      })
    )
  })

  it('throws + logs Failure when superior has no local user mapping', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    mockedPrisma.user.findUnique
      .mockResolvedValueOnce({ id: 'u_initiator', employeeId: '159' })
      .mockResolvedValueOnce(null) // no local user with superior employeeId
    mockedHierarchy.mockResolvedValue({
      employeeId: '159',
      employeeName: 'A',
      employeeEmail: 'a@b.in',
      employeeActive: true,
      superiorId: '184',
      superiorName: 'K',
      superiorEmail: 'k@b.in',
      superiorActive: true,
    })

    await expect(
      initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: 'v_1',
        createdBy: 'u_initiator',
      })
    ).rejects.toThrow(/No local user mapped to superior/)

    expect(mockedAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Failure',
        metadata: expect.objectContaining({ reason: 'superior_user_not_found' }),
      })
    )
  })

  it('escalates to the referrer\'s superior when the initiator\'s superior IS the referring employee', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    // Vendor was referred by employee 184 — who also happens to be the initiator's superior.
    mockedPrisma.vendor.findUnique.mockResolvedValue({ profile: { referredByEmployeeId: '184' } })
    mockedPrisma.user.findUnique
      .mockResolvedValueOnce({ id: 'u_initiator', employeeId: '159' }) // initiator
      .mockResolvedValueOnce({ id: 'u_grand_superior' }) // local lookup for escalated superior
    mockedHierarchy
      // first lookup: initiator 159 → superior 184 (the referrer)
      .mockResolvedValueOnce({
        employeeId: '159',
        employeeName: 'A',
        employeeEmail: 'a@b.in',
        employeeActive: true,
        superiorId: '184',
        superiorName: 'K',
        superiorEmail: 'k@b.in',
        superiorActive: true,
      })
      // second lookup: referrer 184 → superior 200 (the escalated approver)
      .mockResolvedValueOnce({
        employeeId: '184',
        employeeName: 'K',
        employeeEmail: 'k@b.in',
        employeeActive: true,
        superiorId: '200',
        superiorName: 'G',
        superiorEmail: 'g@b.in',
        superiorActive: true,
      })
    mockedPrisma.approvalWorkflow.create.mockResolvedValue({
      id: 'wf_1',
      steps: [],
      workflowDefinition: vendorRegDef(),
    })

    await initiateWorkflow({
      entityType: 'VENDOR_REGISTRATION',
      entityId: 'v_1',
      createdBy: 'u_initiator',
    })

    // Hierarchy API invoked twice: once for the initiator, once for the referrer.
    expect(mockedHierarchy).toHaveBeenCalledTimes(2)
    expect(mockedHierarchy).toHaveBeenNthCalledWith(1, '159')
    expect(mockedHierarchy).toHaveBeenNthCalledWith(2, '184')

    // The escalated superior (200 → u_grand_superior) is assigned, not the referrer.
    expect(mockedPrisma.user.findUnique).toHaveBeenLastCalledWith({
      where: { employeeId: '200' },
      select: { id: true },
    })

    const createdSteps =
      mockedPrisma.approvalWorkflow.create.mock.calls[0][0].data.steps.create
    expect(createdSteps[0]).toMatchObject({
      stepNumber: 1,
      assignedToUserId: 'u_grand_superior',
    })

    expect(mockedAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Success',
        metadata: expect.objectContaining({
          resolvedAssignees: expect.arrayContaining([
            expect.objectContaining({ stepNumber: 1, escalatedFromReferral: true }),
          ]),
        }),
      })
    )
  })

  it('does not escalate when the initiator\'s superior is not the referring employee', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef())
    mockedPrisma.vendor.findUnique.mockResolvedValue({ profile: { referredByEmployeeId: '777' } })
    mockedPrisma.user.findUnique
      .mockResolvedValueOnce({ id: 'u_initiator', employeeId: '159' })
      .mockResolvedValueOnce({ id: 'u_superior' })
    mockedHierarchy.mockResolvedValue({
      employeeId: '159',
      employeeName: 'A',
      employeeEmail: 'a@b.in',
      employeeActive: true,
      superiorId: '184',
      superiorName: 'K',
      superiorEmail: 'k@b.in',
      superiorActive: true,
    })
    mockedPrisma.approvalWorkflow.create.mockResolvedValue({
      id: 'wf_1',
      steps: [],
      workflowDefinition: vendorRegDef(),
    })

    await initiateWorkflow({
      entityType: 'VENDOR_REGISTRATION',
      entityId: 'v_1',
      createdBy: 'u_initiator',
    })

    expect(mockedHierarchy).toHaveBeenCalledTimes(1)
    const createdSteps =
      mockedPrisma.approvalWorkflow.create.mock.calls[0][0].data.steps.create
    expect(createdSteps[0]).toMatchObject({
      stepNumber: 1,
      assignedToUserId: 'u_superior',
    })
  })
})

describe('initiateWorkflow — role-only workflows', () => {
  it('does not call hierarchy API when no step uses INITIATOR_SUPERIOR', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(vendorRegDef('ROLE'))
    mockedPrisma.approvalWorkflow.create.mockResolvedValue({
      id: 'wf_role',
      steps: [],
      workflowDefinition: vendorRegDef('ROLE'),
    })

    await initiateWorkflow({
      entityType: 'VENDOR_REGISTRATION',
      entityId: 'v_1',
      createdBy: 'u_x',
    })

    expect(mockedHierarchy).not.toHaveBeenCalled()
    expect(mockedPrisma.user.findUnique).not.toHaveBeenCalled()

    const createCall = mockedPrisma.approvalWorkflow.create.mock.calls[0][0]
    const createdSteps = createCall.data.steps.create
    expect(createdSteps).toHaveLength(2)
    expect(createdSteps[0].assignedToUserId).toBeUndefined()
    expect(createdSteps[1].assignedToUserId).toBeUndefined()
  })

  it('throws when no active workflow definition is found', async () => {
    mockedPrisma.workflowDefinition.findFirst.mockResolvedValue(null)
    await expect(
      initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: 'v_1',
        createdBy: 'u_x',
      })
    ).rejects.toThrow(/No active workflow definition/)
  })
})
