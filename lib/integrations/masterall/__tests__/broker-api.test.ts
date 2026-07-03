import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { encryptAes128Cbc, decryptAes128Cbc } from '@/lib/crypto/aes'

const KEY = Buffer.from('8080808080808080', 'utf8')
const IV = Buffer.from('8080808080808080', 'utf8')

describe('listBrokers — mock path', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.USE_MOCK_BROKER_API = 'true'
  })

  it('returns page 1 of all 7 mock brokers when no filter', async () => {
    const { listBrokers } = await import('../broker-api')
    const page = await listBrokers()
    expect(page.pageNumber).toBe(1)
    expect(page.totalRecord).toBe(7)
    expect(page.totalPage).toBe(1)
    expect(page.data).toHaveLength(7)
  })

  it('filters by brokerName substring case-insensitively', async () => {
    const { listBrokers } = await import('../broker-api')
    const page = await listBrokers({ brokerName: 'insurance' })
    expect(page.totalRecord).toBe(1)
    expect(page.data[0].brokerName).toMatch(/Insurance/)
  })

  it('paginates: pageSize=2 over 7 records returns 4 pages, last page has 1 row', async () => {
    const { listBrokers } = await import('../broker-api')
    const first = await listBrokers({ pageNumber: 1, pageListCount: 2 })
    expect(first.totalPage).toBe(4)
    expect(first.totalRecord).toBe(7)
    expect(first.data).toHaveLength(2)

    const last = await listBrokers({ pageNumber: 4, pageListCount: 2 })
    expect(last.data).toHaveLength(1)
  })
})

describe('listBrokers — real path (mocked fetch)', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.USE_MOCK_BROKER_API = 'false'
    ;(process.env as Record<string, string>).NODE_ENV = 'production'
    process.env.MASTERALL_API_ENDPOINT = 'https://example.test/brokers'
    process.env.MASTERALL_API_SUBSCRIPTION_KEY = 'test-key'
    process.env.MASTERALL_API_AES_KEY = '8080808080808080'
    process.env.MASTERALL_API_AES_IV = '8080808080808080'
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('encrypts request body with mastername=broker_master', async () => {
    const successBody = JSON.stringify({
      status: 'Success',
      master_name: 'BROKER_MASTER',
      pagenumber: '1',
      totalpage: '1',
      totalrecord: '1',
      data: [{ broker_code: 'ARN-96143', broker_name: 'Nirav Anantray Ghelani' }],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    const fetchMock = vi.fn().mockResolvedValue(new Response(cipher, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const { listBrokers } = await import('../broker-api')
    await listBrokers({ brokerName: 'Nirav' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]
    const sentBody = JSON.parse(init.body) as { data: string }
    const decryptedRequest = decryptAes128Cbc(sentBody.data, KEY, IV)
    const parsedRequest = JSON.parse(decryptedRequest)
    expect(parsedRequest.mastername).toBe('broker_master')
    expect(parsedRequest.broker_name).toBe('Nirav')
    expect(parsedRequest.pagenumber).toBeUndefined()
    expect(parsedRequest.pagelistcount).toBeUndefined()
  })

  it('decrypts 200 response and maps broker_code/broker_name', async () => {
    const successBody = JSON.stringify({
      status: 'Success',
      master_name: 'BROKER_MASTER',
      pagenumber: '1',
      totalpage: '1917',
      totalrecord: '95833',
      data: [{ broker_code: '000077', broker_name: 'Direct Consolidated' }],
    })
    const cipher = encryptAes128Cbc(successBody, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listBrokers } = await import('../broker-api')
    const page = await listBrokers()

    expect(page.pageNumber).toBe(1)
    expect(page.totalPage).toBe(1917)
    expect(page.totalRecord).toBe(95833)
    expect(page.data).toHaveLength(1)
    expect(page.data[0]).toEqual({ brokerCode: '000077', brokerName: 'Direct Consolidated' })
  })

  it('handles double-encoded JSON (Newtonsoft ToString wrap)', async () => {
    const innerJson = JSON.stringify({
      status: 'Success',
      master_name: 'BROKER_MASTER',
      pagenumber: '1',
      totalpage: '1',
      totalrecord: '1',
      data: [{ broker_code: 'BRK999', broker_name: 'Wrapped Broker' }],
    })
    const doubleEncoded = JSON.stringify(innerJson)
    const cipher = encryptAes128Cbc(doubleEncoded, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listBrokers } = await import('../broker-api')
    const page = await listBrokers()
    expect(page.data[0].brokerCode).toBe('BRK999')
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

    const { listBrokers } = await import('../broker-api')
    await expect(listBrokers()).rejects.toThrow(/401/)
  })

  it('throws on schema mismatch (missing data array)', async () => {
    const badBody = JSON.stringify({
      status: 'Success',
      master_name: 'BROKER_MASTER',
      pagenumber: '1',
      totalpage: '1',
      totalrecord: '0',
    })
    const cipher = encryptAes128Cbc(badBody, KEY, IV)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(cipher, { status: 200 })))

    const { listBrokers } = await import('../broker-api')
    await expect(listBrokers()).rejects.toThrow()
  })

  it('throws when endpoint or subscription key not configured', async () => {
    process.env.MASTERALL_API_ENDPOINT = ''
    process.env.MASTERALL_API_SUBSCRIPTION_KEY = ''
    const { listBrokers } = await import('../broker-api')
    await expect(listBrokers()).rejects.toThrow(/not configured/)
  })
})
