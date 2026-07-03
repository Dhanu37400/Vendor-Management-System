import type { SendOptions, VendorEventPayload } from './types'
import { mockSendOracleErp } from './oracle-erp-mock'
import { toOracleSupplier } from './oracle-supplier-mapper'

// Oracle Fusion Cloud "Create Supplier" REST resource, e.g.
//   https://<instance>.fa.<dc>.oraclecloud.com/fscmRestApi/resources/11.13.18.05/suppliers
const ENDPOINT = process.env.ORACLE_ERP_ENDPOINT || ''

// Oracle Fusion REST supports OAuth 2.0 (Bearer) and HTTP Basic auth. Prefer a bearer
// token when supplied; otherwise fall back to Basic (username:password).
const OAUTH_TOKEN = process.env.ORACLE_ERP_OAUTH_TOKEN || ''
const USERNAME = process.env.ORACLE_ERP_USERNAME || ''
const PASSWORD = process.env.ORACLE_ERP_PASSWORD || ''

// Optional: pin the REST framework version Oracle should use to parse child collections.
const REST_FRAMEWORK_VERSION = process.env.ORACLE_ERP_REST_FRAMEWORK_VERSION || ''

const USE_MOCK =
  process.env.NODE_ENV === 'development' || process.env.USE_MOCK_ORACLE_ERP_API === 'true'

const TIMEOUT_MS = 10_000

function buildAuthHeader(): string {
  if (OAUTH_TOKEN) {
    return `Bearer ${OAUTH_TOKEN}`
  }
  if (USERNAME && PASSWORD) {
    return `Basic ${Buffer.from(`${USERNAME}:${PASSWORD}`).toString('base64')}`
  }
  throw new Error(
    'Oracle ERP auth not configured (set ORACLE_ERP_OAUTH_TOKEN, or ORACLE_ERP_USERNAME + ORACLE_ERP_PASSWORD)',
  )
}

export async function sendOracleErp(
  payload: VendorEventPayload,
  opts: SendOptions,
): Promise<void> {
  if (USE_MOCK) {
    return mockSendOracleErp(payload, opts)
  }

  if (!ENDPOINT) {
    throw new Error('Oracle ERP not configured (ORACLE_ERP_ENDPOINT)')
  }

  // Map the VMS vendor onto Oracle's Create Supplier request shape.
  const body = toOracleSupplier(payload.vendor)

  const headers: Record<string, string> = {
    // Oracle Fusion expects the ADF single-resource-item media type for POSTs that
    // create one resource (with nested child collections).
    'Content-Type': 'application/vnd.oracle.adf.resourceitem+json',
    Accept: 'application/json',
    Authorization: buildAuthHeader(),
  }
  if (REST_FRAMEWORK_VERSION) {
    headers['REST-Framework-Version'] = REST_FRAMEWORK_VERSION
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '')
      throw new Error(
        `Oracle ERP ${response.status}${errorBody ? `: ${errorBody.slice(0, 500)}` : ''}`,
      )
    }
  } finally {
    clearTimeout(timeout)
  }
}
