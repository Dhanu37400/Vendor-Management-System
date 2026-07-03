import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/repositories/notification.repository', () => ({
  NOTIFICATION_STATUS: {
    PENDING: 'PENDING',
    SENDING: 'SENDING',
    DELIVERED: 'DELIVERED',
    FAILED: 'FAILED',
  },
  notificationRepository: {
    reapStuckSending: vi.fn(),
    claimBatch: vi.fn(),
    findById: vi.fn(),
    markDelivered: vi.fn(),
    reschedule: vi.fn(),
    markFailed: vi.fn(),
  },
}))

vi.mock('@/lib/integrations/email/email-service', () => ({ sendEmail: vi.fn() }))

vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }))

import { notificationRepository } from '@/lib/repositories/notification.repository'
import { sendEmail } from '@/lib/integrations/email/email-service'
import { dispatchPendingNotifications } from '@/lib/integrations/email/notification-dispatcher'

const repo = notificationRepository as unknown as {
  reapStuckSending: ReturnType<typeof vi.fn>
  claimBatch: ReturnType<typeof vi.fn>
  findById: ReturnType<typeof vi.fn>
  markDelivered: ReturnType<typeof vi.fn>
  reschedule: ReturnType<typeof vi.fn>
  markFailed: ReturnType<typeof vi.fn>
}
const mockedSendEmail = sendEmail as unknown as ReturnType<typeof vi.fn>

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ntf_1',
    type: 'STEP_ASSIGNED',
    workflowId: 'wf_1',
    entityType: 'VENDOR_REGISTRATION',
    entityId: 'vendor_1',
    recipient: 'approver@example.com',
    subject: 'Action required',
    textBody: 'text',
    htmlBody: '<p>html</p>',
    status: 'SENDING',
    attempts: 1,
    maxAttempts: 8,
    createdBy: 'user_1',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  repo.reapStuckSending.mockResolvedValue({ count: 0 })
})

describe('dispatchPendingNotifications', () => {
  it('marks a notification DELIVERED when sendEmail succeeds', async () => {
    repo.claimBatch.mockResolvedValue(['ntf_1'])
    repo.findById.mockResolvedValue(row())
    mockedSendEmail.mockResolvedValue(undefined)

    const summary = await dispatchPendingNotifications()

    expect(mockedSendEmail).toHaveBeenCalledWith({
      to: 'approver@example.com',
      subject: 'Action required',
      text: 'text',
      html: '<p>html</p>',
    })
    expect(repo.markDelivered).toHaveBeenCalledWith('ntf_1')
    expect(repo.reschedule).not.toHaveBeenCalled()
    expect(summary).toMatchObject({ claimed: 1, delivered: 1, retried: 0, failed: 0 })
  })

  it('reschedules with exponential backoff when send fails below maxAttempts', async () => {
    repo.claimBatch.mockResolvedValue(['ntf_1'])
    repo.findById.mockResolvedValue(row({ attempts: 3, maxAttempts: 8 }))
    mockedSendEmail.mockRejectedValue(new Error('SMTP timeout'))

    const summary = await dispatchPendingNotifications()

    expect(repo.markDelivered).not.toHaveBeenCalled()
    expect(repo.markFailed).not.toHaveBeenCalled()
    expect(repo.reschedule).toHaveBeenCalledTimes(1)
    const [, arg] = repo.reschedule.mock.calls[0]
    expect(arg.lastError).toContain('SMTP timeout')
    expect(arg.nextAttemptAt).toBeInstanceOf(Date)
    // attempts=3 -> 2^3 = 8s backoff
    const deltaMs = arg.nextAttemptAt.getTime() - Date.now()
    expect(deltaMs).toBeGreaterThan(6_000)
    expect(deltaMs).toBeLessThanOrEqual(8_000)
    expect(summary).toMatchObject({ retried: 1, delivered: 0, failed: 0 })
  })

  it('dead-letters (FAILED) once attempts reach maxAttempts', async () => {
    repo.claimBatch.mockResolvedValue(['ntf_1'])
    repo.findById.mockResolvedValue(row({ attempts: 8, maxAttempts: 8 }))
    mockedSendEmail.mockRejectedValue(new Error('still failing'))

    const summary = await dispatchPendingNotifications()

    expect(repo.markFailed).toHaveBeenCalledWith('ntf_1', expect.stringContaining('still failing'))
    expect(repo.reschedule).not.toHaveBeenCalled()
    expect(summary).toMatchObject({ failed: 1, delivered: 0, retried: 0 })
  })

  it('reports reaped stuck-SENDING rows in the summary', async () => {
    repo.reapStuckSending.mockResolvedValue({ count: 2 })
    repo.claimBatch.mockResolvedValue([])

    const summary = await dispatchPendingNotifications()

    expect(summary).toMatchObject({ reaped: 2, claimed: 0 })
  })
})
