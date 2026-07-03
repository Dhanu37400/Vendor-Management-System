import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { encryptAes128Cbc, decryptAes128Cbc } from '@/lib/crypto/aes'

const KEY = Buffer.from('8080808080808080', 'utf8')
const IV = Buffer.from('8080808080808080', 'utf8')

describe('listEmployees — mock path', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.USE_MOCK_EMPLOYEE_API = 'true'
  })

  it('returns all 12 mock employees when no filter', async () => {
    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees()
    expect(list.totalRecord).toBe(12)
    expect(list.data).toHaveLength(12)
    expect(list.data[0]).toEqual({ employeeId: 'EMP001', firstName: 'Aarav', lastName: 'Sharma' })
  })

  it('filters by employeeName substring case-insensitively', async () => {
    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees({ employeeName: 'mEHta' })
    expect(list.totalRecord).toBe(1)
    expect(list.data[0].lastName).toBe('Mehta')
  })

  it('matches across the full name (first + last)', async () => {
    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees({ employeeName: 'Meera Kris' })
    expect(list.totalRecord).toBe(1)
    expect(list.data[0].firstName).toBe('Meera')
  })

  it('returns empty data + totalRecord 0 when nothing matches', async () => {
    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees({ employeeName: 'zzzzz-no-such-employee' })
    expect(list.totalRecord).toBe(0)
    expect(list.data).toHaveLength(0)
  })
})

describe('listEmployees — real path (mocked fetch)', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.USE_MOCK_EMPLOYEE_API = 'false'
    ;(process.env as Record<string, string>).NODE_ENV = 'production'
    process.env.MASTERALL_API_ENDPOINT = 'https://example.test/getmasterall'
    process.env.MASTERALL_API_SUBSCRIPTION_KEY = 'test-key'
    process.env.MASTERALL_API_AES_KEY = '8080808080808080'
    process.env.MASTERALL_API_AES_IV = '8080808080808080'
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('encrypts request body with mastername=user_master_with_search and forwards employee_name', async () => {
    const successBody = JSON.stringify({
      status: 'Success',
      master_name: 'USER_MASTER_WITH_SEARCH',
      data: [{ EMPLOYEE_ID: '9995', FIRST_NAME: 'Santosh', LAST_NAME: 'Baitha' }],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    const fetchMock = vi.fn().mockResolvedValue(new Response(cipher, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const { listEmployees } = await import('../employee-api')
    await listEmployees({ employeeName: 'Santosh Baitha' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]
    const sentBody = JSON.parse(init.body) as { data: string }
    const decryptedRequest = decryptAes128Cbc(sentBody.data, KEY, IV)
    const parsedRequest = JSON.parse(decryptedRequest)
    expect(parsedRequest.mastername).toBe('user_master_with_search')
    expect(parsedRequest.employee_name).toBe('Santosh Baitha')
  })

  it('omits employee_name when no filter is provided', async () => {
    const successBody = JSON.stringify({
      status: 'Success',
      master_name: 'USER_MASTER_WITH_SEARCH',
      data: [],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    const fetchMock = vi.fn().mockResolvedValue(new Response(cipher, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const { listEmployees } = await import('../employee-api')
    await listEmployees()

    const [, init] = fetchMock.mock.calls[0]
    const sentBody = JSON.parse(init.body) as { data: string }
    const parsedRequest = JSON.parse(decryptAes128Cbc(sentBody.data, KEY, IV))
    expect(parsedRequest.mastername).toBe('user_master_with_search')
    expect(parsedRequest.employee_name).toBeUndefined()
  })

  it('decrypts 200 response and maps EMPLOYEE_ID/FIRST_NAME/LAST_NAME', async () => {
    const successBody = JSON.stringify({
      status: 'Success',
      master_name: 'USER_MASTER_WITH_SEARCH',
      data: [
        { EMPLOYEE_ID: '1040', FIRST_NAME: 'Jagdeep', LAST_NAME: 'Singh' },
        { EMPLOYEE_ID: '9995', FIRST_NAME: 'Santosh', LAST_NAME: 'Baitha' },
      ],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees()

    expect(list.totalRecord).toBe(2)
    expect(list.data).toEqual([
      { employeeId: '1040', firstName: 'Jagdeep', lastName: 'Singh' },
      { employeeId: '9995', firstName: 'Santosh', lastName: 'Baitha' },
    ])
  })

  it('returns duplicate rows as-is (no client-side dedup)', async () => {
    const successBody = JSON.stringify({
      status: 'Success',
      master_name: 'USER_MASTER_WITH_SEARCH',
      data: [
        { EMPLOYEE_ID: '9995', FIRST_NAME: 'Santosh', LAST_NAME: 'Baitha' },
        { EMPLOYEE_ID: '9995', FIRST_NAME: 'Santosh', LAST_NAME: 'Baitha' },
      ],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees({ employeeName: 'Santosh Baitha' })
    expect(list.totalRecord).toBe(2)
    expect(list.data).toHaveLength(2)
    expect(list.data[0]).toEqual(list.data[1])
  })

  it('handles double-encoded JSON (Newtonsoft ToString wrap)', async () => {
    const innerJson = JSON.stringify({
      status: 'Success',
      master_name: 'USER_MASTER_WITH_SEARCH',
      data: [{ EMPLOYEE_ID: '1', FIRST_NAME: 'Wrapped', LAST_NAME: 'Emp' }],
    })
    const cipher = encryptAes128Cbc(JSON.stringify(innerJson), KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listEmployees } = await import('../employee-api')
    const list = await listEmployees()
    expect(list.data[0].firstName).toBe('Wrapped')
  })

  it('throws with status code on 401 plaintext response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ statusCode: 401, message: 'Access denied' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    )

    const { listEmployees } = await import('../employee-api')
    await expect(listEmployees()).rejects.toThrow(/401/)
  })

  it('throws on schema mismatch (missing data array)', async () => {
    const badBody = JSON.stringify({
      status: 'Success',
      master_name: 'USER_MASTER_WITH_SEARCH',
    })
    const cipher = encryptAes128Cbc(badBody, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listEmployees } = await import('../employee-api')
    await expect(listEmployees()).rejects.toThrow()
  })

  it('throws when endpoint or subscription key not configured', async () => {
    process.env.MASTERALL_API_ENDPOINT = ''
    process.env.MASTERALL_API_SUBSCRIPTION_KEY = ''
    const { listEmployees } = await import('../employee-api')
    await expect(listEmployees()).rejects.toThrow(/not configured/)
  })
})
