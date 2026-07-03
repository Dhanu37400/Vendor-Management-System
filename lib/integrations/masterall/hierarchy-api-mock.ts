import type { HierarchyRecord } from './hierarchy-api'

interface MockEntry {
  record?: HierarchyRecord
  error?: { statusCode: number; message: string }
}

export const MOCK_HIERARCHY_DATA: Record<string, MockEntry> = {
  '159': {
    record: {
      employeeId: '159',
      employeeName: 'Ananth Subramanian',
      employeeEmail: 'ananth.subramanian@example.in',
      employeeActive: true,
      superiorId: '184',
      superiorName: 'Krishnan Ramchandran',
      superiorEmail: 'krishnan.ramchandran@example.in',
      superiorActive: true,
    },
  },
  '184': {
    record: {
      employeeId: '184',
      employeeName: 'Krishnan Ramchandran',
      employeeEmail: 'krishnan.ramchandran@example.in',
      employeeActive: true,
      superiorId: '999',
      superiorName: 'Inactive Manager',
      superiorEmail: 'inactive.manager@example.in',
      superiorActive: false,
    },
  },
  '500': {
    record: {
      employeeId: '500',
      employeeName: 'Finance Lead',
      employeeEmail: 'financelead@vms.local',
      employeeActive: true,
      superiorId: '',
      superiorName: '',
      superiorEmail: '',
      superiorActive: false,
    },
  },
}

export async function mockGetHierarchyData(employeeId: string): Promise<HierarchyRecord> {
  await new Promise((resolve) => setTimeout(resolve, 50))

  const entry = MOCK_HIERARCHY_DATA[employeeId]
  if (entry?.record) return entry.record

  throw new Error(`Hierarchy API 404: no record for employeeId=${employeeId}`)
}
