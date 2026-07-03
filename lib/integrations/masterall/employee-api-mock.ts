import type { EmployeeList, EmployeeRecord, ListEmployeesOptions } from './employee-api'

export const MOCK_EMPLOYEES: EmployeeRecord[] = [
  { employeeId: 'EMP001', firstName: 'Aarav', lastName: 'Sharma' },
  { employeeId: 'EMP002', firstName: 'Diya', lastName: 'Mehta' },
  { employeeId: 'EMP003', firstName: 'Arjun', lastName: 'Patel' },
  { employeeId: 'EMP004', firstName: 'Sara', lastName: 'Iyer' },
  { employeeId: 'EMP005', firstName: 'Vikram', lastName: 'Reddy' },
  { employeeId: 'EMP006', firstName: 'Anaya', lastName: 'Gupta' },
  { employeeId: 'EMP007', firstName: 'Rohan', lastName: 'Singh' },
  { employeeId: 'EMP008', firstName: 'Ishaan', lastName: 'Kumar' },
  { employeeId: 'EMP009', firstName: 'Priya', lastName: 'Nair' },
  { employeeId: 'EMP010', firstName: 'Karan', lastName: 'Joshi' },
  { employeeId: 'EMP011', firstName: 'Meera', lastName: 'Krishnan' },
  { employeeId: 'EMP012', firstName: 'Devansh', lastName: 'Bhatt' },
]

export async function mockListEmployees(opts: ListEmployeesOptions = {}): Promise<EmployeeList> {
  await new Promise((resolve) => setTimeout(resolve, 50))

  const filter = opts.employeeName?.trim().toLowerCase()
  const filtered = filter
    ? MOCK_EMPLOYEES.filter((e) =>
        `${e.firstName} ${e.lastName}`.toLowerCase().includes(filter)
      )
    : MOCK_EMPLOYEES

  return { data: filtered, totalRecord: filtered.length }
}
