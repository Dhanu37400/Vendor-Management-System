import { prisma } from '@/lib/db'
import { logAudit } from '@/lib/audit'
import { deriveStatus, fetchValidation, RazorpayWebhookValidationResult, BankVerificationStatus } from '@/lib/integrations/razorpay/razorpay-verification'

type AccountForApply = {
  id: string
  verificationStatus: BankVerificationStatus
  razorpayFavId: string | null
}

export type ResultSource = 'webhook' | 'poll'

export async function applyValidationResult(
  account: AccountForApply,
  result: RazorpayWebhookValidationResult,
  source: ResultSource,
): Promise<BankVerificationStatus> {
  const newStatus = deriveStatus(result)

  await prisma.vendorBankAccount.update({
    where: { id: account.id },
    data: {
      verificationStatus: newStatus,
      registeredName: result.registeredName,
      nameMatchScore: result.nameMatchScore,
      verifiedAt: result.status === 'completed' ? new Date() : null,
      verificationFailureReason: result.failureReason,
    },
  })

  await logAudit({
    userId: 'system',
    action: 'bank_validation.status_changed',
    entityType: 'VendorBankAccount',
    entityId: account.id,
    status: 'Success',
    metadata: {
      previousStatus: account.verificationStatus,
      newStatus,
      favId: result.favId,
      nameMatchScore: result.nameMatchScore,
      registeredName: result.registeredName,
      source,
    },
  })

  return newStatus
}

export interface ReconcileSummary {
  scanned: number
  polled: number
  updated: number
  stillPending: number
  errors: number
  skippedAged: number
}

export async function reconcilePendingValidations(): Promise<ReconcileSummary> {
  const maxAgeHours = Number(process.env.RAZORPAY_POLL_MAX_AGE_HOURS || 24)
  const batchSize = Number(process.env.RAZORPAY_POLL_BATCH_SIZE || 50)
  const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000)

  const pending = await prisma.vendorBankAccount.findMany({
    where: {
      verificationStatus: 'PENDING',
      razorpayFavId: { not: null },
    },
    orderBy: { createdAt: 'asc' },
    take: batchSize,
    select: {
      id: true,
      verificationStatus: true,
      razorpayFavId: true,
      createdAt: true,
    },
  })

  const summary: ReconcileSummary = {
    scanned: pending.length,
    polled: 0,
    updated: 0,
    stillPending: 0,
    errors: 0,
    skippedAged: 0,
  }

  for (const account of pending) {
    if (account.createdAt < cutoff) {
      summary.skippedAged++
      continue
    }
    if (!account.razorpayFavId) continue

    try {
      const result = await fetchValidation(account.razorpayFavId)
      summary.polled++

      if (result.status === 'created') {
        summary.stillPending++
        continue
      }

      await applyValidationResult(
        { id: account.id, verificationStatus: account.verificationStatus, razorpayFavId: account.razorpayFavId },
        result,
        'poll',
      )
      summary.updated++
    } catch (err) {
      summary.errors++
      console.error(`[razorpay-reconcile] favId=${account.razorpayFavId} failed:`, err)
      await logAudit({
        userId: 'system',
        action: 'bank_validation.poll_error',
        entityType: 'VendorBankAccount',
        entityId: account.id,
        status: 'Failure',
        metadata: { favId: account.razorpayFavId, error: err instanceof Error ? err.message : String(err) },
      })
    }
  }

  return summary
}
