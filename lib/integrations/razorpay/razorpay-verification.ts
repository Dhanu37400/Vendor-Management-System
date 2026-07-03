import { mockCreateValidation, mockFetchValidation } from './razorpay-verification-mock'

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || ''
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || ''
const RAZORPAY_SOURCE_ACCOUNT_NUMBER = process.env.RAZORPAY_SOURCE_ACCOUNT_NUMBER || ''
const RAZORPAY_API_ENDPOINT = process.env.RAZORPAY_API_ENDPOINT || 'https://api.razorpay.com'
const USE_MOCK = process.env.NODE_ENV === 'development' || process.env.USE_MOCK_RAZORPAY_API === 'true'

export const NAME_MATCH_THRESHOLD = 80

export interface RazorpayValidationRequest {
  bankAccountId: string
  accountNumber: string
  ifsc: string
  accountHolderName: string
  vendorEmail: string
  vendorPhone: string
  vendorId: string
}

export interface RazorpayValidationCreatedResponse {
  favId: string
  faId: string
  contactId: string
  status: 'created'
}

export interface RazorpayWebhookValidationResult {
  favId: string
  status: 'created' | 'completed' | 'failed'
  accountStatus: 'active' | 'invalid' | 'closed' | string | null
  registeredName: string | null
  nameMatchScore: number | null
  utr: string | null
  failureReason: string | null
}

export type BankVerificationStatus = 'NOT_VERIFIED' | 'PENDING' | 'VERIFIED' | 'NAME_MISMATCH' | 'INVALID' | 'FAILED'

export function deriveStatus(r: RazorpayWebhookValidationResult): BankVerificationStatus {
  if (r.status === 'created') return 'PENDING'
  if (r.status === 'failed') return 'FAILED'
  if (r.accountStatus !== 'active') return 'INVALID'
  if (r.nameMatchScore == null || r.nameMatchScore < NAME_MATCH_THRESHOLD) return 'NAME_MISMATCH'
  return 'VERIFIED'
}

async function callRealRazorpayAPI(req: RazorpayValidationRequest): Promise<RazorpayValidationCreatedResponse> {
  const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(`${RAZORPAY_API_ENDPOINT}/v1/fund_accounts/validations`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source_account_number: RAZORPAY_SOURCE_ACCOUNT_NUMBER,
        validation_type: 'pennydrop',
        reference_id: `vba_${req.bankAccountId}`,
        notes: { 
          vendor_id: req.vendorId, 
          bank_account_id: req.bankAccountId 
        },
        fund_account: {
          account_type: 'bank_account',
          bank_account: {
            name: req.accountHolderName,
            ifsc: req.ifsc.toUpperCase(),
            account_number: req.accountNumber,
          },
          contact: {
            name: req.accountHolderName,
            email: req.vendorEmail || 'no-email@vendor.invalid',
            contact: req.vendorPhone || '0000000000',
            type: 'vendor',
            reference_id: req.vendorId,
          },
        },
      }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      const errBody = await response.text()
      throw new Error(`Razorpay validation failed: ${response.status} ${errBody}`)
    }

    const data = await response.json()
    return {
      favId: data.id,
      faId: data.fund_account.id,
      contactId: data.fund_account.contact.id,
      status: 'created' as const,
    }
  } catch (err) {
    clearTimeout(timeout)
    throw err
  }
}

export async function createBankAccountValidation(
  req: RazorpayValidationRequest
): Promise<RazorpayValidationCreatedResponse> {
  try {
    const response = USE_MOCK
      ? await mockCreateValidation(req)
      : await callRealRazorpayAPI(req)

    return response
  } catch (error) {
    console.error('Razorpay verification error:', error)
    throw error instanceof Error ? error : new Error('Failed to verify bank account')
  }
}

async function callRealRazorpayFetch(favId: string): Promise<RazorpayWebhookValidationResult> {
  const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(`${RAZORPAY_API_ENDPOINT}/v1/fund_accounts/validations/${favId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
      },
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      const errBody = await response.text()
      throw new Error(`Razorpay fetch failed: ${response.status} ${errBody}`)
    }

    const data = await response.json()
    const validationResults = data.validation_results || {}
    const statusDetails = data.status_details || {}

    return {
      favId: data.id,
      status: data.status,
      accountStatus: validationResults.account_status ?? null,
      registeredName: validationResults.registered_name ?? null,
      nameMatchScore: validationResults.name_match_score ?? null,
      utr: data.utr ?? null,
      failureReason: statusDetails.description ?? statusDetails.reason ?? null,
    }
  } catch (err) {
    clearTimeout(timeout)
    throw err
  }
}

export async function fetchValidation(favId: string): Promise<RazorpayWebhookValidationResult> {
  try {
    return USE_MOCK
      ? await mockFetchValidation(favId)
      : await callRealRazorpayFetch(favId)
  } catch (error) {
    console.error('Razorpay fetch error:', error)
    throw error instanceof Error ? error : new Error('Failed to fetch bank validation status')
  }
}
