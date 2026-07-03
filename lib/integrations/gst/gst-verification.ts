import { mockVerifyGST } from './gst-verification-mock'
import { extractPANFromGST } from '@/lib/utils/gst'

const GST_TOKEN_ENDPOINT = process.env.CYGNET_TOKEN_ENDPOINT || 'https://qa-api-cygnetbridgeflow.cygnet.one/iamapi/authenticate/get_token'
const GST_API_ENDPOINT = process.env.GST_API_ENDPOINT || 'https://qa-api-cygnetbridgeflow.cygnet.one/apihub/Fame/searchgstin'
const GST_CLIENT_ID = process.env.CYGNET_CLIENT_ID || ''
const GST_CLIENT_SECRET = process.env.CYGNET_CLIENT_SECRET || ''
const USE_MOCK_GST_API = process.env.USE_MOCK_GST_API === 'true'

interface RawTokenResponse {
  result?: {
    access_token?: string
    refresh_token?: string | null
    token_type?: string
    expires_in?: number
  }
  statusCode?: number
  success?: boolean
  message?: string
}

let cachedToken: { value: string; expiresAt: number } | null = null

export function _resetGSTTokenCacheForTests() {
  cachedToken = null
}

async function getCygnetGSTToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(GST_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: GST_CLIENT_ID,
        client_secret: GST_CLIENT_SECRET,
      }).toString(),
      signal: controller.signal,
    })

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const snippet = body.slice(0, 500)
      console.error(`Cygnet GST token endpoint ${res.status} body:`, snippet)
      throw new Error(`GST token endpoint returned ${res.status}${snippet ? `: ${snippet}` : ''}`)
    }

    const json = (await res.json()) as RawTokenResponse
    const token = json?.result?.access_token
    const expiresIn = json?.result?.expires_in ?? 3600

    if (!token) {
      throw new Error('No access_token in GST token response')
    }

    cachedToken = {
      value: token,
      expiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
    }
    return token
  } finally {
    clearTimeout(timeout)
  }
}

export interface GSTVerificationResponse {
  success: boolean
  message?: string
  statusCode?: number
  txnid?: string
  ver?: string | null
  timestamp?: string | null
  result?: {
    status_CD: number
    data: Array<{
      gstin: string
      lgnm: string
      tradeNam?: string
      sts: string
      rgdt: string
      ctb: string
      dty?: string
      pradr: {
        addr: {
          bnm?: string
          st?: string
          loc?: string
          bno?: string
          flno?: string
          dst: string
          landMark?: string
          locality?: string
          lt?: string
          lg?: string
          geocodelvl?: string
          pncd: string
          stcd: string
          city?: string | null
        }
        ntr?: string
      }
      adadr?: Array<{
        addr: {
          bnm?: string
          st?: string
          loc?: string
          bno?: string
          flno?: string
          dst: string
          lt?: string
          lg?: string
          pncd: string
          stcd: string
          city?: string | null
        }
        ntr?: string
      }>
      nba?: string[]
      lstupdt: string
      cxdt?: string
      stjCd?: string
      stj?: string
      ctjCd?: string
      ctj?: string
      einvoiceStatus?: string
      turnoverslab?: string
    }>
  }
  errorCode?: string
}

export interface GSTDetails {
  gstin: string
  legalName: string
  tradeName?: string
  status: 'Active' | 'Cancelled' | 'Suspended' | 'Unknown'
  registrationDate: string
  businessType: string
  address: {
    building?: string
    street?: string
    location?: string
    city?: string
    district: string
    state: string
    pincode: string
    fullAddress: string
  }
  businessActivities?: string[]
  lastUpdated: string
  /** PAN number extracted from GSTIN (positions 3-12) */
  panNumber?: string
}

function parseDate(ddmmyyyy: string): string {
  const [day, month, year] = ddmmyyyy.split('/')
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

function buildFullAddress(addr: NonNullable<GSTVerificationResponse['result']>['data'][number]['pradr']['addr']): string {
  const parts = [
    addr.flno,
    addr.bno,
    addr.bnm,
    addr.st,
    addr.loc,
    addr.landMark,
    addr.locality,
    addr.dst,
    addr.stcd,
    addr.pncd
  ].filter(Boolean)
  return parts.join(', ')
}

function transformResponse(response: GSTVerificationResponse): GSTDetails {
  if (!response.success || !response.result) {
    throw new Error(response.message || 'Failed to verify GST number')
  }

  const data = response.result.data?.[0]
  if (!data || !data.pradr || !data.pradr.addr) {
    console.error('GST response missing expected fields. Raw response:', JSON.stringify(response))
    throw new Error(response.message || 'GST response missing principal address data')
  }
  const addr = data.pradr.addr

  // Extract PAN from GSTIN for automatic PAN population
  const panNumber = extractPANFromGST(data.gstin)

  return {
    gstin: data.gstin,
    legalName: data.lgnm,
    tradeName: data.tradeNam,
    status: ['Active', 'Cancelled', 'Suspended'].includes(data.sts)
      ? data.sts as 'Active' | 'Cancelled' | 'Suspended'
      : 'Unknown',
    registrationDate: parseDate(data.rgdt),
    businessType: data.ctb,
    address: {
      building: addr.bnm,
      street: addr.st,
      location: addr.loc,
      city: addr.city ?? undefined,
      district: addr.dst,
      state: addr.stcd,
      pincode: addr.pncd,
      fullAddress: buildFullAddress(addr)
    },
    businessActivities: data.nba,
    lastUpdated: parseDate(data.lstupdt),
    panNumber: panNumber || undefined
  }
}

async function callRealGSTAPI(gstin: string): Promise<GSTVerificationResponse> {
  const token = await getCygnetGSTToken()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(GST_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        gstin: gstin,
        showfilingdata: false,
        showfilingfrq: false,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      if (response.status === 401) {
        cachedToken = null
      }
      const body = await response.text().catch(() => '')
      const snippet = body.slice(0, 500)
      throw new Error(`GST API returned ${response.status}${snippet ? `: ${snippet}` : ''}`)
    }

    const json = await response.json()
    
    return json
  } finally {
    clearTimeout(timeout)
  }
}

export async function verifyGSTNumber(gstin: string): Promise<GSTDetails> {

  try {
    const response = USE_MOCK_GST_API 
      ? await mockVerifyGST(gstin)
      : await callRealGSTAPI(gstin)

    return transformResponse(response)
  } catch (error) {
    console.error('GST verification error:', error)
    throw error instanceof Error ? error : new Error('Failed to verify GST number')
  }
}
