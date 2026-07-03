import crypto from 'crypto'
import { RazorpayWebhookValidationResult } from './razorpay-verification'

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || ''
  if (!secret || !signature) return false
  
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'))
  } catch {
    return false
  }
}

export function parseWebhook(rawBody: string): RazorpayWebhookValidationResult {
  const payload = JSON.parse(rawBody)
  const entity = payload.payload?.['fund_account.validation']?.entity
  
  if (!entity) {
    throw new Error('Invalid webhook payload structure')
  }
  
  const validationResults = entity.validation_results || {}
  const statusDetails = entity.status_details || {}
  
  return {
    favId: entity.id,
    status: entity.status,
    accountStatus: validationResults.account_status || null,
    registeredName: validationResults.registered_name || null,
    nameMatchScore: validationResults.name_match_score || null,
    utr: entity.utr || null,
    failureReason: statusDetails.description || statusDetails.reason || null,
  }
}
