import { describe, it, expect } from 'vitest'
import {
  deriveStatus,
  NAME_MATCH_THRESHOLD,
  type RazorpayWebhookValidationResult,
} from '../razorpay-verification'
import {
  mockCreateValidation,
  mockBuildWebhookPayload,
} from '../razorpay-verification-mock'

function buildResult(overrides: Partial<RazorpayWebhookValidationResult> = {}): RazorpayWebhookValidationResult {
  return {
    favId: 'fav_test',
    status: 'completed',
    accountStatus: 'active',
    registeredName: 'Test Holder',
    nameMatchScore: 100,
    utr: 'UTR123',
    failureReason: null,
    ...overrides,
  }
}

describe('deriveStatus', () => {
  it('returns VERIFIED when active + score at threshold', () => {
    expect(deriveStatus(buildResult({ nameMatchScore: NAME_MATCH_THRESHOLD }))).toBe('VERIFIED')
  })

  it('returns VERIFIED when active + score above threshold', () => {
    expect(deriveStatus(buildResult({ nameMatchScore: 100 }))).toBe('VERIFIED')
  })

  it('returns NAME_MISMATCH when active but score below threshold', () => {
    expect(deriveStatus(buildResult({ nameMatchScore: NAME_MATCH_THRESHOLD - 1 }))).toBe('NAME_MISMATCH')
  })

  it('returns NAME_MISMATCH when active but score is null', () => {
    expect(deriveStatus(buildResult({ nameMatchScore: null }))).toBe('NAME_MISMATCH')
  })

  it('returns INVALID when accountStatus is not active', () => {
    expect(deriveStatus(buildResult({ accountStatus: 'invalid', nameMatchScore: null, registeredName: null })))
      .toBe('INVALID')
  })

  it('returns INVALID when accountStatus is closed', () => {
    expect(deriveStatus(buildResult({ accountStatus: 'closed', nameMatchScore: null }))).toBe('INVALID')
  })

  it('returns INVALID when accountStatus is null', () => {
    expect(deriveStatus(buildResult({ accountStatus: null, nameMatchScore: null }))).toBe('INVALID')
  })

  it('returns FAILED when status is failed regardless of accountStatus', () => {
    expect(deriveStatus(buildResult({ status: 'failed', accountStatus: 'active', nameMatchScore: 100 })))
      .toBe('FAILED')
  })

  it('returns FAILED when status is failed and other fields are null', () => {
    expect(deriveStatus(buildResult({
      status: 'failed',
      accountStatus: null,
      registeredName: null,
      nameMatchScore: null,
    }))).toBe('FAILED')
  })
})

describe('mockCreateValidation', () => {
  it('returns the documented response shape', async () => {
    const result = await mockCreateValidation({
      bankAccountId: 'vba_test',
      accountNumber: '12345670001',
      ifsc: 'HDFC0001234',
      accountHolderName: 'Test',
      vendorEmail: 'a@b.c',
      vendorPhone: '0000000000',
      vendorId: 'v_test',
    })
    expect(result.status).toBe('created')
    expect(result.favId).toMatch(/^fav_mock_/)
    expect(result.faId).toMatch(/^fa_mock_/)
    expect(result.contactId).toMatch(/^cont_mock_/)
  })
})

describe('mockBuildWebhookPayload', () => {
  it('returns VERIFIED-shape payload for accounts ending in 0001', () => {
    const p = mockBuildWebhookPayload('fav_x', '12345670001')
    expect(p.status).toBe('completed')
    expect(p.accountStatus).toBe('active')
    expect(p.nameMatchScore).toBe(100)
    expect(deriveStatus(p)).toBe('VERIFIED')
  })

  it('returns NAME_MISMATCH-shape payload for accounts ending in 0002', () => {
    const p = mockBuildWebhookPayload('fav_x', '12345670002')
    expect(p.status).toBe('completed')
    expect(p.accountStatus).toBe('active')
    expect(p.nameMatchScore).toBeLessThan(NAME_MATCH_THRESHOLD)
    expect(deriveStatus(p)).toBe('NAME_MISMATCH')
  })

  it('returns INVALID-shape payload for accounts ending in 0003', () => {
    const p = mockBuildWebhookPayload('fav_x', '12345670003')
    expect(p.status).toBe('completed')
    expect(p.accountStatus).toBe('invalid')
    expect(deriveStatus(p)).toBe('INVALID')
  })

  it('returns FAILED-shape payload for accounts ending in 0004', () => {
    const p = mockBuildWebhookPayload('fav_x', '12345670004')
    expect(p.status).toBe('failed')
    expect(deriveStatus(p)).toBe('FAILED')
  })

  it('defaults to a verifiable payload for unknown suffixes', () => {
    const p = mockBuildWebhookPayload('fav_x', '12345679999')
    expect(p.status).toBe('completed')
    expect(p.accountStatus).toBe('active')
    expect(deriveStatus(p)).toBe('VERIFIED')
  })

  it('preserves the favId passed in', () => {
    const p = mockBuildWebhookPayload('fav_specific_id', '12345670001')
    expect(p.favId).toBe('fav_specific_id')
  })
})
