import { vendorRepository } from '@/lib/repositories/vendor.repository'
import type { SendOptions, VendorEventPayload } from './types'
import { mockSendKotaker } from './kotaker-mock'
import { toKotakerVendor } from './kotaker-vendor-mapper'

// KotakER "InsertVendorData" API. UAT endpoint (docs/kotakER.md):
//   https://kotakdevintapim.kotakmf.in/v1/internaluat/InsertVendorData
const ENDPOINT = process.env.KOTAKER_ENDPOINT || ''

// The API authenticates via a subscription key header (NOT an API key). Defaults to the
// UAT key from the spec so the integration works out-of-box in UAT, mirroring how
// kotak-masterall.ts defaults its AES material.
const SUBSCRIPTION_KEY =
  process.env.KOTAKER_SUBSCRIPTION_KEY || 'a874012da2814e58b3ce284805610023'

const USE_MOCK =
  process.env.NODE_ENV === 'development' || process.env.USE_MOCK_KOTAKER_API === 'true'

const TIMEOUT_MS = 10_000

// Shape of the KotakER response body (success or business error). The API can return a
// business error with HTTP 200, so the body must always be inspected.
type KotakerResponse = {
  VendorCode?: string | number
  Remark?: string
  error?: { code?: string; message?: string }
  statusCode?: number
  message?: string
}

export async function sendKotaker(
  payload: VendorEventPayload,
  opts: SendOptions,
): Promise<void> {
  if (USE_MOCK) {
    return mockSendKotaker(payload, opts)
  }

  if (!ENDPOINT) {
    throw new Error('KotakER not configured (KOTAKER_ENDPOINT)')
  }

  // Map the VMS vendor onto KotakER's flat InsertVendorData request body.
  const body = toKotakerVendor(payload.vendor)

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Kmamc-Subscription-Key': SUBSCRIPTION_KEY,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timeout)
  }

  // Transport / gateway failures (e.g. 403 "Forbidden" for a non-whitelisted IP) — let the
  // outbox treat these as recoverable and retry.
  if (!response.ok) {
    const errBody = await response.text().catch(() => '')
    throw new Error(`KotakER ${response.status}${errBody ? `: ${errBody.slice(0, 500)}` : ''}`)
  }

  const data = (await response.json().catch(() => ({}))) as KotakerResponse

  // Business error in the body (can arrive with HTTP 200).
  if (data.error) {
    const code = data.error.code ?? ''
    const message = data.error.message ?? ''
    // "GSTIN Already Exist" means the vendor is already in the KotakER master — treat as an
    // idempotent success so the outbox marks the delivery DELIVERED instead of retrying on
    // re-delivery / VENDOR_UPDATED (the spec only documents an Insert).
    if (code === 'Err-003' && /GSTIN Already Exist/i.test(message)) {
      console.info('[kotaker] vendor already exists, treating as delivered', {
        idempotencyKey: opts.idempotencyKey,
        vendorId: payload.entityId,
      })
      return
    }
    throw new Error(`KotakER ${code}${message ? `: ${message}` : ''}`)
  }

  // Success — persist the KotakER-assigned vendor code back to the vendor record.
  if (data.VendorCode !== undefined && data.VendorCode !== null) {
    await vendorRepository.updateCore(payload.entityId, {
      kotakErVendorCode: String(data.VendorCode),
    })
    console.info('[kotaker] delivered', {
      idempotencyKey: opts.idempotencyKey,
      vendorId: payload.entityId,
      vendorCode: data.VendorCode,
      remark: data.Remark,
    })
    return
  }

  // Neither a known error nor a VendorCode — fail so the outbox retries rather than
  // silently swallowing an unexpected response shape.
  throw new Error(`KotakER unexpected response: ${JSON.stringify(data).slice(0, 500)}`)
}
