import { mockVerifyMsme } from './msme-api-mock'

const CYGNET_TOKEN_ENDPOINT = process.env.CYGNET_TOKEN_ENDPOINT || 'https://api-qa.cygnetfintech.com/iamapi/authenticate/get_token'
const CYGNET_MSME_VERIFY_ENDPOINT = process.env.CYGNET_MSME_VERIFY_ENDPOINT || 'https://api-qa.cygnetfintech.com/apihub/Fintech/msmeverification'
const CYGNET_CLIENT_ID = process.env.CYGNET_CLIENT_ID || ''
const CYGNET_CLIENT_SECRET = process.env.CYGNET_CLIENT_SECRET || ''

function shouldUseMockMsmeApi(): boolean {
  const env = process.env.NODE_ENV
  if (env === 'development' || env === 'test') return true
  return process.env.USE_MOCK_MSME_API === 'true'
}

const UDYAM_FORMAT = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/

export interface RawMsmeEnterpriseTypeEntry {
  classification_year: string
  enterprise_type: string
  classification_date: string
}

export interface RawMsmeMainDetails {
  enterprise_type_list?: RawMsmeEnterpriseTypeEntry[]
  name_of_enterprise?: string
  major_activity?: string
  social_category?: string
  date_of_commencement?: string
  dic_name?: string
  state?: string
  applied_date?: string
  flat?: string
  name_of_building?: string
  road?: string
  village?: string
  block?: string
  city?: string
  pin?: string
  mobile_number?: string
  email?: string
  organization_type?: string
  gender?: string
  date_of_incorporation?: string
  msme_dfo?: string
  registration_date?: string
}

export interface RawMsmeVerifyResponse {
  result?: {
    client_id?: string
    uan?: string
    main_details?: RawMsmeMainDetails
  }
  statusCode?: number
  success?: boolean
  message?: string
}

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

export type MsmeType = 'MICRO' | 'SMALL' | 'MEDIUM'

export interface MsmeVerificationDetails {
  idNumber: string
  enterpriseName: string
  organisationType: string
  majorActivity: string
  msmeType: MsmeType
  classificationYear: string
  classificationDate: string
  registrationDate: string
  dateOfCommencement: string
  address: {
    flat?: string
    building?: string
    road?: string
    city: string
    state: string
    pincode: string
  }
  contact: {
    mobileMasked?: string
    email?: string
  }
  rawClassifications: Array<{
    year: string
    type: string
    date: string
  }>
}

export type MsmeAPIErrorCode =
  | 'INVALID_FORMAT'
  | 'NOT_FOUND'
  | 'AUTH_FAILED'
  | 'UPSTREAM_ERROR'
  | 'TIMEOUT'

export class MSMEAPIError extends Error {
  constructor(public code: MsmeAPIErrorCode, message: string) {
    super(message)
    this.name = 'MSMEAPIError'
  }
}

let cachedToken: { value: string; expiresAt: number } | null = null

export function _resetTokenCacheForTests() {
  cachedToken = null
}

async function getCygnetToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(CYGNET_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: CYGNET_CLIENT_ID,
        client_secret: CYGNET_CLIENT_SECRET,
      }).toString(),
      signal: controller.signal,
    })

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const snippet = body.slice(0, 500)
      console.error(`Cygnet token endpoint ${res.status} body:`, snippet)
      throw new MSMEAPIError(
        'AUTH_FAILED',
        `Token endpoint returned ${res.status}${snippet ? `: ${snippet}` : ''}`,
      )
    }

    const json = (await res.json()) as RawTokenResponse
    const token = json?.result?.access_token
    const expiresIn = json?.result?.expires_in ?? 3600

    if (!token) {
      throw new MSMEAPIError('AUTH_FAILED', 'No access_token in token response')
    }

    cachedToken = {
      value: token,
      expiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
    }
    return token
  } catch (err) {
    if (err instanceof MSMEAPIError) throw err
    if (err instanceof Error && err.name === 'AbortError') {
      throw new MSMEAPIError('TIMEOUT', 'MSME token request timed out')
    }
    throw new MSMEAPIError('AUTH_FAILED', err instanceof Error ? err.message : 'Failed to obtain Cygnet token')
  } finally {
    clearTimeout(timeout)
  }
}

async function callRealMsmeAPI(idNumber: string): Promise<RawMsmeVerifyResponse> {
  const token = await getCygnetToken()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)

  try {
    const res = await fetch(CYGNET_MSME_VERIFY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id_number: idNumber }),
      signal: controller.signal,
    })

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const snippet = body.slice(0, 500)
      console.error(`Cygnet MSME verify endpoint ${res.status} body:`, snippet)

      if (res.status === 401) {
        cachedToken = null
        throw new MSMEAPIError(
          'AUTH_FAILED',
          `MSME verification rejected access token${snippet ? `: ${snippet}` : ''}`,
        )
      }
      if (res.status === 404) {
        throw new MSMEAPIError(
          'NOT_FOUND',
          snippet ? `MSME number not found: ${snippet}` : 'MSME number not found',
        )
      }
      throw new MSMEAPIError(
        'UPSTREAM_ERROR',
        `MSME verification returned ${res.status}${snippet ? `: ${snippet}` : ''}`,
      )
    }

    return (await res.json()) as RawMsmeVerifyResponse
  } catch (err) {
    if (err instanceof MSMEAPIError) throw err
    if (err instanceof Error && err.name === 'AbortError') {
      throw new MSMEAPIError('TIMEOUT', 'MSME verification request timed out')
    }
    throw new MSMEAPIError('UPSTREAM_ERROR', err instanceof Error ? err.message : 'Upstream MSME call failed')
  } finally {
    clearTimeout(timeout)
  }
}

function normaliseMsmeType(raw: string): MsmeType {
  const upper = raw.trim().toUpperCase()
  if (upper === 'MICRO' || upper === 'SMALL' || upper === 'MEDIUM') {
    return upper
  }
  throw new MSMEAPIError('UPSTREAM_ERROR', `Unrecognised MSME enterprise_type "${raw}"`)
}

function classificationYearKey(year: string): number {
  const match = year.match(/(\d{4})/)
  return match ? parseInt(match[1], 10) : 0
}

export function transformResponse(raw: RawMsmeVerifyResponse): MsmeVerificationDetails {
  if (!raw || raw.success === false || !raw.result || !raw.result.main_details) {
    if (raw?.statusCode === 404) {
      throw new MSMEAPIError('NOT_FOUND', raw.message || 'MSME number not found')
    }
    throw new MSMEAPIError('UPSTREAM_ERROR', raw?.message || 'MSME verification response missing details')
  }

  const main = raw.result.main_details
  const list = main.enterprise_type_list ?? []

  if (list.length === 0) {
    throw new MSMEAPIError('UPSTREAM_ERROR', 'MSME response missing enterprise classification list')
  }

  const sorted = [...list].sort(
    (a, b) => classificationYearKey(b.classification_year) - classificationYearKey(a.classification_year),
  )
  const latest = sorted[0]

  return {
    idNumber: raw.result.uan ?? '',
    enterpriseName: main.name_of_enterprise ?? '',
    organisationType: main.organization_type ?? '',
    majorActivity: main.major_activity ?? '',
    msmeType: normaliseMsmeType(latest.enterprise_type),
    classificationYear: latest.classification_year,
    classificationDate: latest.classification_date,
    registrationDate: main.registration_date ?? main.applied_date ?? '',
    dateOfCommencement: main.date_of_commencement ?? '',
    address: {
      flat: main.flat,
      building: main.name_of_building,
      road: main.road,
      city: main.city ?? '',
      state: main.state ?? '',
      pincode: main.pin ?? '',
    },
    contact: {
      mobileMasked: main.mobile_number,
      email: main.email,
    },
    rawClassifications: sorted.map(entry => ({
      year: entry.classification_year,
      type: entry.enterprise_type,
      date: entry.classification_date,
    })),
  }
}

export async function verifyMsmeNumber(idNumber: string): Promise<MsmeVerificationDetails> {
  if (!UDYAM_FORMAT.test(idNumber)) {
    throw new MSMEAPIError(
      'INVALID_FORMAT',
      'Invalid Udyam number format. Expected UDYAM-XX-NN-NNNNNNN.',
    )
  }

  const raw = shouldUseMockMsmeApi()
    ? await mockVerifyMsme(idNumber)
    : await callRealMsmeAPI(idNumber)

  return transformResponse(raw)
}
