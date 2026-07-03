import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import crypto from 'crypto'
import {
  deriveStatus,
  type BankVerificationStatus,
} from '../razorpay-verification'
import { mockCreateValidation, mockBuildWebhookPayload } from '../razorpay-verification-mock'
import { verifyWebhookSignature, parseWebhook } from '../razorpay-webhook'
import { validationWebhookSchema } from '@/lib/validations/razorpay-webhook'

const TEST_SECRET = 'e2e_webhook_secret'

interface FakeBankAccount {
  id: string
  accountNumber: string
  ifscCode: string
  accountHolderName: string
  vendorId: string
  razorpayFavId: string | null
  razorpayFaId: string | null
  razorpayContactId: string | null
  verificationStatus: BankVerificationStatus
  registeredName: string | null
  nameMatchScore: number | null
  verifiedAt: Date | null
  verificationFailureReason: string | null
  verificationAttemptCount: number
}

interface FakeAuditEntry {
  action: string
  entityType: string
  entityId?: string
  metadata?: Record<string, unknown>
}

describe('Razorpay validation end-to-end (mock-driven)', () => {
  const originalSecret = process.env.RAZORPAY_WEBHOOK_SECRET
  const originalUseMock = process.env.USE_MOCK_RAZORPAY_API

  beforeAll(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_SECRET
    process.env.USE_MOCK_RAZORPAY_API = 'true'
  })

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET
    else process.env.RAZORPAY_WEBHOOK_SECRET = originalSecret
    if (originalUseMock === undefined) delete process.env.USE_MOCK_RAZORPAY_API
    else process.env.USE_MOCK_RAZORPAY_API = originalUseMock
  })

  function buildAccount(accountNumber: string): FakeBankAccount {
    return {
      id: `vba_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      accountNumber,
      ifscCode: 'HDFC0001234',
      accountHolderName: 'Test Account Holder',
      vendorId: 'v_test_vendor',
      razorpayFavId: null,
      razorpayFaId: null,
      razorpayContactId: null,
      verificationStatus: 'NOT_VERIFIED',
      registeredName: null,
      nameMatchScore: null,
      verifiedAt: null,
      verificationFailureReason: null,
      verificationAttemptCount: 0,
    }
  }

  function buildWebhookEnvelope(result: ReturnType<typeof mockBuildWebhookPayload>) {
    return {
      event: result.status === 'completed'
        ? 'fund_account.validation.completed'
        : 'fund_account.validation.failed',
      payload: {
        'fund_account.validation': {
          entity: {
            id: result.favId,
            status: result.status,
            utr: result.utr,
            reference_id: 'vba_e2e',
            validation_results: {
              account_status: result.accountStatus,
              registered_name: result.registeredName,
              name_match_score: result.nameMatchScore,
              details: null,
            },
            status_details: {
              description: result.failureReason,
              source: null,
              reason: null,
            },
          },
        },
      },
    }
  }

  async function simulateWebhookDelivery(
    rawBody: string,
    signature: string,
    accounts: Map<string, FakeBankAccount>,
    audit: FakeAuditEntry[]
  ): Promise<{ status: number; body: Record<string, unknown> }> {
    if (!verifyWebhookSignature(rawBody, signature)) {
      return { status: 401, body: { error: 'Invalid signature' } }
    }

    const parsed = JSON.parse(rawBody)
    const validated = validationWebhookSchema.safeParse(parsed)
    if (!validated.success) {
      return { status: 400, body: { error: 'Bad payload' } }
    }

    const result = parseWebhook(rawBody)
    let account: FakeBankAccount | undefined
    for (const acc of accounts.values()) {
      if (acc.razorpayFavId === result.favId) {
        account = acc
        break
      }
    }

    if (!account) {
      audit.push({
        action: 'bank_validation.webhook_orphan',
        entityType: 'VendorBankAccount',
        metadata: { favId: result.favId },
      })
      return { status: 200, body: { ok: true, orphan: true } }
    }

    const previousStatus = account.verificationStatus
    const newStatus = deriveStatus(result)

    account.verificationStatus = newStatus
    account.registeredName = result.registeredName
    account.nameMatchScore = result.nameMatchScore
    account.verifiedAt = result.status === 'completed' ? new Date() : null
    account.verificationFailureReason = result.failureReason

    audit.push({
      action: 'bank_validation.status_changed',
      entityType: 'VendorBankAccount',
      entityId: account.id,
      metadata: { previousStatus, newStatus, favId: result.favId },
    })

    return { status: 200, body: { ok: true } }
  }

  it('flips a bank account from PENDING to VERIFIED when a happy-path webhook arrives', async () => {
    const accounts = new Map<string, FakeBankAccount>()
    const audit: FakeAuditEntry[] = []
    const account = buildAccount('12345670001')
    accounts.set(account.id, account)

    const created = await mockCreateValidation({
      bankAccountId: account.id,
      accountNumber: account.accountNumber,
      ifsc: account.ifscCode,
      accountHolderName: account.accountHolderName,
      vendorEmail: 'test@vendor.invalid',
      vendorPhone: '0000000000',
      vendorId: account.vendorId,
    })

    expect(created.status).toBe('created')
    expect(created.favId).toMatch(/^fav_mock_/)

    account.razorpayFavId = created.favId
    account.razorpayFaId = created.faId
    account.razorpayContactId = created.contactId
    account.verificationStatus = 'PENDING'
    account.verificationAttemptCount += 1
    audit.push({
      action: 'bank_validation.initiated',
      entityType: 'VendorBankAccount',
      entityId: account.id,
      metadata: { favId: created.favId },
    })

    expect(account.verificationStatus).toBe('PENDING')
    expect(account.razorpayFavId).toBeTruthy()

    const webhookResult = mockBuildWebhookPayload(created.favId, account.accountNumber)
    const envelope = buildWebhookEnvelope(webhookResult)
    const rawBody = JSON.stringify(envelope)
    const signature = crypto.createHmac('sha256', TEST_SECRET).update(rawBody).digest('hex')

    const response = await simulateWebhookDelivery(rawBody, signature, accounts, audit)

    expect(response.status).toBe(200)
    expect(account.verificationStatus).toBe('VERIFIED')
    expect(account.registeredName).toBe('Test Account Holder')
    expect(account.nameMatchScore).toBe(100)
    expect(account.verifiedAt).toBeInstanceOf(Date)
    expect(account.verificationFailureReason).toBeNull()

    const initiated = audit.filter(a => a.action === 'bank_validation.initiated')
    const statusChanged = audit.filter(a => a.action === 'bank_validation.status_changed')
    expect(initiated).toHaveLength(1)
    expect(statusChanged).toHaveLength(1)
    expect(statusChanged[0].metadata).toMatchObject({
      previousStatus: 'PENDING',
      newStatus: 'VERIFIED',
      favId: created.favId,
    })
  })

  it('flips a bank account to NAME_MISMATCH for accounts ending in 0002', async () => {
    const accounts = new Map<string, FakeBankAccount>()
    const audit: FakeAuditEntry[] = []
    const account = buildAccount('12345670002')
    accounts.set(account.id, account)

    const created = await mockCreateValidation({
      bankAccountId: account.id,
      accountNumber: account.accountNumber,
      ifsc: account.ifscCode,
      accountHolderName: account.accountHolderName,
      vendorEmail: 'test@vendor.invalid',
      vendorPhone: '0000000000',
      vendorId: account.vendorId,
    })

    account.razorpayFavId = created.favId
    account.verificationStatus = 'PENDING'

    const envelope = buildWebhookEnvelope(mockBuildWebhookPayload(created.favId, account.accountNumber))
    const rawBody = JSON.stringify(envelope)
    const signature = crypto.createHmac('sha256', TEST_SECRET).update(rawBody).digest('hex')

    const response = await simulateWebhookDelivery(rawBody, signature, accounts, audit)

    expect(response.status).toBe(200)
    expect(account.verificationStatus).toBe('NAME_MISMATCH')
    expect(account.nameMatchScore).toBeLessThan(80)
  })

  it('flips a bank account to FAILED for accounts ending in 0004', async () => {
    const accounts = new Map<string, FakeBankAccount>()
    const audit: FakeAuditEntry[] = []
    const account = buildAccount('12345670004')
    accounts.set(account.id, account)

    const created = await mockCreateValidation({
      bankAccountId: account.id,
      accountNumber: account.accountNumber,
      ifsc: account.ifscCode,
      accountHolderName: account.accountHolderName,
      vendorEmail: 'test@vendor.invalid',
      vendorPhone: '0000000000',
      vendorId: account.vendorId,
    })

    account.razorpayFavId = created.favId
    account.verificationStatus = 'PENDING'

    const envelope = buildWebhookEnvelope(mockBuildWebhookPayload(created.favId, account.accountNumber))
    const rawBody = JSON.stringify(envelope)
    const signature = crypto.createHmac('sha256', TEST_SECRET).update(rawBody).digest('hex')

    const response = await simulateWebhookDelivery(rawBody, signature, accounts, audit)

    expect(response.status).toBe(200)
    expect(account.verificationStatus).toBe('FAILED')
    expect(account.verifiedAt).toBeNull()
    expect(account.verificationFailureReason).toBe('Bank service unavailable')
  })

  it('rejects a webhook with an invalid signature without mutating any account', async () => {
    const accounts = new Map<string, FakeBankAccount>()
    const audit: FakeAuditEntry[] = []
    const account = buildAccount('12345670001')
    account.razorpayFavId = 'fav_mock_existing'
    account.verificationStatus = 'PENDING'
    accounts.set(account.id, account)

    const envelope = buildWebhookEnvelope(mockBuildWebhookPayload('fav_mock_existing', account.accountNumber))
    const rawBody = JSON.stringify(envelope)
    const badSignature = crypto.createHmac('sha256', 'wrong_secret').update(rawBody).digest('hex')

    const response = await simulateWebhookDelivery(rawBody, badSignature, accounts, audit)

    expect(response.status).toBe(401)
    expect(account.verificationStatus).toBe('PENDING')
    expect(audit).toHaveLength(0)
  })

  it('returns 200 + orphan when no matching account is found (Razorpay should not retry)', async () => {
    const accounts = new Map<string, FakeBankAccount>()
    const audit: FakeAuditEntry[] = []

    const envelope = buildWebhookEnvelope(mockBuildWebhookPayload('fav_unknown_999', '12345670001'))
    const rawBody = JSON.stringify(envelope)
    const signature = crypto.createHmac('sha256', TEST_SECRET).update(rawBody).digest('hex')

    const response = await simulateWebhookDelivery(rawBody, signature, accounts, audit)

    expect(response.status).toBe(200)
    expect(response.body.orphan).toBe(true)
    expect(audit.find(a => a.action === 'bank_validation.webhook_orphan')).toBeDefined()
  })
})
