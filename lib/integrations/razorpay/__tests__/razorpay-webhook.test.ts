import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import crypto from 'crypto'
import { verifyWebhookSignature, parseWebhook } from '../razorpay-webhook'
import { validationWebhookSchema } from '@/lib/validations/razorpay-webhook'

const TEST_SECRET = 'test_webhook_secret_for_unit_tests'

function sign(body: string, secret: string = TEST_SECRET): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex')
}

function buildCompletedPayload(overrides: Partial<{
  favId: string
  accountStatus: string
  registeredName: string
  nameMatchScore: number
}> = {}) {
  return {
    event: 'fund_account.validation.completed' as const,
    payload: {
      'fund_account.validation': {
        entity: {
          id: overrides.favId ?? 'fav_test_123',
          status: 'completed' as const,
          utr: 'UTR12345',
          reference_id: 'vba_xyz',
          validation_results: {
            account_status: overrides.accountStatus ?? 'active',
            registered_name: overrides.registeredName ?? 'Test Holder',
            name_match_score: overrides.nameMatchScore ?? 100,
            details: null,
          },
          status_details: {
            description: null,
            source: null,
            reason: null,
          },
        },
      },
    },
  }
}

function buildFailedPayload() {
  return {
    event: 'fund_account.validation.failed' as const,
    payload: {
      'fund_account.validation': {
        entity: {
          id: 'fav_failed_456',
          status: 'failed' as const,
          utr: null,
          reference_id: 'vba_abc',
          validation_results: {
            account_status: null,
            registered_name: null,
            name_match_score: null,
            details: null,
          },
          status_details: {
            description: 'Bank service unavailable',
            source: 'bank',
            reason: 'TIMEOUT',
          },
        },
      },
    },
  }
}

describe('verifyWebhookSignature', () => {
  const originalSecret = process.env.RAZORPAY_WEBHOOK_SECRET

  beforeAll(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_SECRET
  })

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.RAZORPAY_WEBHOOK_SECRET
    } else {
      process.env.RAZORPAY_WEBHOOK_SECRET = originalSecret
    }
  })

  it('passes for valid HMAC-SHA256 of body using configured secret', () => {
    const body = JSON.stringify(buildCompletedPayload())
    const signature = sign(body)
    expect(verifyWebhookSignature(body, signature)).toBe(true)
  })

  it('rejects when signature does not match', () => {
    const body = JSON.stringify(buildCompletedPayload())
    const wrongSignature = sign(body, 'different_secret')
    expect(verifyWebhookSignature(body, wrongSignature)).toBe(false)
  })

  it('rejects when body has been tampered with after signing', () => {
    const original = JSON.stringify(buildCompletedPayload())
    const signature = sign(original)
    const tamperedBody = original.replace('fav_test_123', 'fav_attacker_999')
    expect(verifyWebhookSignature(tamperedBody, signature)).toBe(false)
  })

  it('rejects when secret is missing in env', () => {
    const previous = process.env.RAZORPAY_WEBHOOK_SECRET
    delete process.env.RAZORPAY_WEBHOOK_SECRET
    try {
      const body = JSON.stringify(buildCompletedPayload())
      const signature = sign(body)
      expect(verifyWebhookSignature(body, signature)).toBe(false)
    } finally {
      process.env.RAZORPAY_WEBHOOK_SECRET = previous
    }
  })

  it('rejects when signature is empty', () => {
    const body = JSON.stringify(buildCompletedPayload())
    expect(verifyWebhookSignature(body, '')).toBe(false)
  })

  it('rejects when signature is malformed (not hex)', () => {
    const body = JSON.stringify(buildCompletedPayload())
    expect(verifyWebhookSignature(body, 'not-a-hex-signature')).toBe(false)
  })
})

describe('validationWebhookSchema', () => {
  it('accepts a valid completed payload', () => {
    const result = validationWebhookSchema.safeParse(buildCompletedPayload())
    expect(result.success).toBe(true)
  })

  it('accepts a valid failed payload', () => {
    const result = validationWebhookSchema.safeParse(buildFailedPayload())
    expect(result.success).toBe(true)
  })

  it('rejects unknown event names', () => {
    const payload: Record<string, unknown> = buildCompletedPayload()
    payload.event = 'fund_account.created'
    const result = validationWebhookSchema.safeParse(payload)
    expect(result.success).toBe(false)
  })

  it('rejects payload missing the entity object', () => {
    const broken = {
      event: 'fund_account.validation.completed',
      payload: { 'fund_account.validation': {} },
    }
    const result = validationWebhookSchema.safeParse(broken)
    expect(result.success).toBe(false)
  })

  it('rejects payload with non-numeric name_match_score', () => {
    const payload = buildCompletedPayload()
    const validationResults = payload.payload['fund_account.validation'].entity.validation_results as Record<string, unknown>
    validationResults.name_match_score = 'high'
    const result = validationWebhookSchema.safeParse(payload)
    expect(result.success).toBe(false)
  })
})

describe('parseWebhook', () => {
  it('extracts the validation result from a completed payload', () => {
    const payload = buildCompletedPayload({
      favId: 'fav_xyz',
      accountStatus: 'active',
      registeredName: 'Real Holder',
      nameMatchScore: 92,
    })
    const result = parseWebhook(JSON.stringify(payload))
    expect(result.favId).toBe('fav_xyz')
    expect(result.status).toBe('completed')
    expect(result.accountStatus).toBe('active')
    expect(result.registeredName).toBe('Real Holder')
    expect(result.nameMatchScore).toBe(92)
    expect(result.utr).toBe('UTR12345')
  })

  it('extracts failure reason from status_details on failed payload', () => {
    const result = parseWebhook(JSON.stringify(buildFailedPayload()))
    expect(result.status).toBe('failed')
    expect(result.failureReason).toBe('Bank service unavailable')
    expect(result.accountStatus).toBeNull()
    expect(result.registeredName).toBeNull()
    expect(result.nameMatchScore).toBeNull()
  })

  it('throws on payload missing the validation entity', () => {
    const broken = JSON.stringify({ payload: { 'fund_account.validation': {} } })
    expect(() => parseWebhook(broken)).toThrow()
  })
})
