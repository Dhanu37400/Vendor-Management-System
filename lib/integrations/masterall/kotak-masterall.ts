import { encryptAes128Cbc, decryptAes128Cbc } from '@/lib/crypto/aes'

const ENDPOINT = process.env.MASTERALL_API_ENDPOINT || ''
const SUB_KEY = process.env.MASTERALL_API_SUBSCRIPTION_KEY || ''
const KEY = Buffer.from(process.env.MASTERALL_API_AES_KEY || '8080808080808080', 'utf8')
const IV = Buffer.from(process.env.MASTERALL_API_AES_IV || '8080808080808080', 'utf8')

export function isMasterAllConfigured(): boolean {
  return Boolean(ENDPOINT && SUB_KEY)
}

export async function callMasterAll(upstreamBody: Record<string, string>): Promise<unknown> {
  if (!ENDPOINT || !SUB_KEY) {
    throw new Error(
      'Masterall API not configured (MASTERALL_API_ENDPOINT / MASTERALL_API_SUBSCRIPTION_KEY)'
    )
  }

  const encrypted = encryptAes128Cbc(JSON.stringify(upstreamBody), KEY, IV)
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
      throw new Error(`Masterall API ${response.status}: ${JSON.stringify(errBody)}`)
    }

    const cipherText = await response.text()
    const plain = decryptAes128Cbc(cipherText, KEY, IV)
    let parsed: unknown = JSON.parse(plain)
    if (typeof parsed === 'string') parsed = JSON.parse(parsed)
    return parsed
  } finally {
    clearTimeout(timeout)
  }
}
