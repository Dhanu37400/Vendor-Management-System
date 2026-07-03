import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { encryptAes128Cbc } from '@/lib/crypto/aes'

const KEY = Buffer.from('8080808080808080', 'utf8')
const IV = Buffer.from('8080808080808080', 'utf8')

describe('getHierarchyData — mock path', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.USE_MOCK_HIERARCHY_API = 'true'
  })

  it('returns canned record for known employeeId=159', async () => {
    const { getHierarchyData } = await import('../hierarchy-api')
    const record = await getHierarchyData('159')
    expect(record.employeeId).toBe('159')
    expect(record.superiorId).toBe('184')
    expect(record.superiorActive).toBe(true)
  })

  it('returns inactive-superior fixture for employeeId=184', async () => {
    const { getHierarchyData } = await import('../hierarchy-api')
    const record = await getHierarchyData('184')
    expect(record.superiorId).toBe('999')
    expect(record.superiorActive).toBe(false)
  })

  it('returns no-superior fixture for employeeId=500', async () => {
    const { getHierarchyData } = await import('../hierarchy-api')
    const record = await getHierarchyData('500')
    expect(record.superiorId).toBe('')
    expect(record.superiorActive).toBe(false)
  })

  it('throws for unknown employeeIds', async () => {
    const { getHierarchyData } = await import('../hierarchy-api')
    await expect(getHierarchyData('UNKNOWN')).rejects.toThrow(/no record/)
  })
})

describe('getHierarchyData — real path (mocked fetch)', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.USE_MOCK_HIERARCHY_API = 'false'
    ;(process.env as Record<string, string>).NODE_ENV = 'production'
    process.env.HIERARCHY_API_ENDPOINT = 'https://example.test/hierarchy'
    process.env.HIERARCHY_API_SUBSCRIPTION_KEY = 'test-key'
    process.env.HIERARCHY_API_AES_KEY = '8080808080808080'
    process.env.HIERARCHY_API_AES_IV = '8080808080808080'
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('decrypts 200 response and maps fields', async () => {
    const successBody = JSON.stringify({
      Data: [
        {
          EMPLOYEE_ID: '159',
          EMPLOYEE_NAME: 'Ananth Subramanian',
          EMPLOYEE_EMAILID: 'a@b.in',
          EMPLOYEE_ACTIVE_STATUS: 'YES',
          SUPERIOR_ID: '184',
          SUPERIOR_NAME: 'Krishnan Ramchandran',
          SUPERIOR_EMAILID: 'k@b.in',
          SUPERIOR_ACTIVE_STATUS: 'YES',
        },
      ],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(cipher, { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const { getHierarchyData } = await import('../hierarchy-api')
    const record = await getHierarchyData('159')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(record.employeeId).toBe('159')
    expect(record.superiorId).toBe('184')
    expect(record.employeeActive).toBe(true)
    expect(record.superiorActive).toBe(true)
  })

  it('handles double-encoded JSON (Newtonsoft ToString wrap)', async () => {
    const innerJson = JSON.stringify({
      Data: [
        {
          EMPLOYEE_ID: '160',
          EMPLOYEE_NAME: 'X',
          EMPLOYEE_EMAILID: 'x@y.in',
          EMPLOYEE_ACTIVE_STATUS: 'YES',
          SUPERIOR_ID: '200',
          SUPERIOR_NAME: 'Y',
          SUPERIOR_EMAILID: 'y@z.in',
          SUPERIOR_ACTIVE_STATUS: 'NO',
        },
      ],
    })
    // Wrap the JSON in a JSON string (simulates JsonConvert.ToString)
    const doubleEncoded = JSON.stringify(innerJson)
    const cipher = encryptAes128Cbc(doubleEncoded, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { getHierarchyData } = await import('../hierarchy-api')
    const record = await getHierarchyData('160')
    expect(record.employeeId).toBe('160')
    expect(record.superiorActive).toBe(false)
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

    const { getHierarchyData } = await import('../hierarchy-api')
    await expect(getHierarchyData('159')).rejects.toThrow(/401/)
  })

  it('throws on schema mismatch (missing SUPERIOR_ID)', async () => {
    const badBody = JSON.stringify({
      Data: [
        {
          EMPLOYEE_ID: '159',
          EMPLOYEE_NAME: 'A',
          EMPLOYEE_EMAILID: 'a@b.in',
          EMPLOYEE_ACTIVE_STATUS: 'YES',
          // SUPERIOR_ID missing
          SUPERIOR_NAME: 'K',
          SUPERIOR_EMAILID: 'k@b.in',
          SUPERIOR_ACTIVE_STATUS: 'YES',
        },
      ],
    })
    const cipher = encryptAes128Cbc(badBody, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { getHierarchyData } = await import('../hierarchy-api')
    await expect(getHierarchyData('159')).rejects.toThrow()
  })

  it('throws when endpoint or subscription key not configured', async () => {
    process.env.HIERARCHY_API_ENDPOINT = ''
    process.env.HIERARCHY_API_SUBSCRIPTION_KEY = ''
    const { getHierarchyData } = await import('../hierarchy-api')
    await expect(getHierarchyData('159')).rejects.toThrow(/not configured/)
  })
})
