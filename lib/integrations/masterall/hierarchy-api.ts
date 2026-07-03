import { z } from 'zod'
import { encryptAes128Cbc, decryptAes128Cbc } from '@/lib/crypto/aes'
import { mockGetHierarchyData } from './hierarchy-api-mock'

const ENDPOINT = process.env.HIERARCHY_API_ENDPOINT || ''
const SUB_KEY = process.env.HIERARCHY_API_SUBSCRIPTION_KEY || ''
const KEY = Buffer.from(process.env.HIERARCHY_API_AES_KEY || '8080808080808080', 'utf8')
const IV = Buffer.from(process.env.HIERARCHY_API_AES_IV || '8080808080808080', 'utf8')
const USE_MOCK_HIERARCHY_API =
  process.env.NODE_ENV === 'development' || process.env.USE_MOCK_HIERARCHY_API === 'true'

const ResponseSchema = z.object({
  Data: z
    .array(
      z.object({
        EMPLOYEE_ID: z.string(),
        EMPLOYEE_NAME: z.string(),
        EMPLOYEE_EMAILID: z.string(),
        EMPLOYEE_ACTIVE_STATUS: z.string(),
        SUPERIOR_ID: z.string(),
        SUPERIOR_NAME: z.string(),
        SUPERIOR_EMAILID: z.string(),
        SUPERIOR_ACTIVE_STATUS: z.string(),
      })
    )
    .min(1),
})

export interface HierarchyRecord {
  employeeId: string
  employeeName: string
  employeeEmail: string
  employeeActive: boolean
  superiorId: string
  superiorName: string
  superiorEmail: string
  superiorActive: boolean
}

async function callRealHierarchyAPI(employeeId: string): Promise<HierarchyRecord> {
  if (!ENDPOINT || !SUB_KEY) {
    throw new Error('Hierarchy API not configured (HIERARCHY_API_ENDPOINT / HIERARCHY_API_SUBSCRIPTION_KEY)')
  }

  const encrypted = encryptAes128Cbc(JSON.stringify({ employeeid: employeeId }), KEY, IV)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Kmamc-Subscription-Key': SUB_KEY,
      },
      body: JSON.stringify({ data: encrypted }),
      signal: controller.signal,
    })

    if (response.status !== 200) {
      const errBody = await response.json().catch(() => ({}))
      throw new Error(`Hierarchy API ${response.status}: ${JSON.stringify(errBody)}`)
    }

    const cipherText = await response.text()
    const plain = decryptAes128Cbc(cipherText, KEY, IV)
    let parsed: unknown = JSON.parse(plain)
    // Backend wraps the JSON twice via Newtonsoft.Json.JsonConvert.ToString — unwrap once if needed.
    if (typeof parsed === 'string') parsed = JSON.parse(parsed)

    const validated = ResponseSchema.parse(parsed)
    const row = validated.Data[0]

    return {
      employeeId: row.EMPLOYEE_ID,
      employeeName: row.EMPLOYEE_NAME,
      employeeEmail: row.EMPLOYEE_EMAILID,
      employeeActive: row.EMPLOYEE_ACTIVE_STATUS.toUpperCase() === 'YES',
      superiorId: row.SUPERIOR_ID,
      superiorName: row.SUPERIOR_NAME,
      superiorEmail: row.SUPERIOR_EMAILID,
      superiorActive: row.SUPERIOR_ACTIVE_STATUS.toUpperCase() === 'YES',
    }
  } finally {
    clearTimeout(timeout)
  }
}

export async function getHierarchyData(employeeId: string): Promise<HierarchyRecord> {
  if (USE_MOCK_HIERARCHY_API) {
    return mockGetHierarchyData(employeeId)
  }

  try {
    return await callRealHierarchyAPI(employeeId)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Hierarchy API call failed'
    throw new Error(`Hierarchy lookup failed for employeeId=${employeeId}: ${message}`, {
      cause: error,
    })
  }
}
