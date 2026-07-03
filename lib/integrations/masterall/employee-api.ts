import { z } from 'zod'
import { callMasterAll } from './kotak-masterall'
import { mockListEmployees } from './employee-api-mock'

const USE_MOCK_EMPLOYEE_API =
  process.env.NODE_ENV === 'development' || process.env.USE_MOCK_EMPLOYEE_API === 'true'

const ResponseSchema = z.object({
  status: z.literal('Success'),
  data: z.array(
    z.object({
      EMPLOYEE_ID: z.string(),
      FIRST_NAME: z.string(),
      LAST_NAME: z.string(),
    })
  ),
})

export interface EmployeeRecord {
  employeeId: string
  firstName: string
  lastName: string
}

export interface EmployeeList {
  data: EmployeeRecord[]
  totalRecord: number
}

export interface ListEmployeesOptions {
  employeeName?: string
}

async function callRealEmployeeAPI(opts: ListEmployeesOptions): Promise<EmployeeList> {
  const upstreamBody: Record<string, string> = {
    mastername: 'user_master_with_search',
  }
  if (opts.employeeName?.trim()) {
    upstreamBody.employee_name = opts.employeeName.trim()
  }

  const parsed = await callMasterAll(upstreamBody)
  const validated = ResponseSchema.parse(parsed)

  const data = validated.data.map((row) => ({
    employeeId: row.EMPLOYEE_ID,
    firstName: row.FIRST_NAME,
    lastName: row.LAST_NAME,
  }))

  return { data, totalRecord: data.length }
}

export async function listEmployees(opts: ListEmployeesOptions = {}): Promise<EmployeeList> {
  if (USE_MOCK_EMPLOYEE_API) {
    return mockListEmployees(opts)
  }

  try {
    return await callRealEmployeeAPI(opts)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Employee API call failed'
    throw new Error(`Employee lookup failed: ${message}`, { cause: error })
  }
}
