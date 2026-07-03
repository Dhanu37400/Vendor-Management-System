import { NextRequest, NextResponse } from 'next/server'
import { verifyWebhookSignature, parseWebhook } from '@/lib/integrations/razorpay/razorpay-webhook'
import { applyValidationResult } from '@/lib/integrations/razorpay/razorpay-reconcile'
import { validationWebhookSchema } from '@/lib/validations/razorpay-webhook'
import { prisma } from '@/lib/db'
import { logAudit } from '@/lib/audit'

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('x-razorpay-signature') || ''

    if (!verifyWebhookSignature(rawBody, signature)) {
      console.error('Invalid webhook signature')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const parsed = JSON.parse(rawBody)
    const validated = validationWebhookSchema.safeParse(parsed)
    
    if (!validated.success) {
      console.error('Invalid webhook payload:', validated.error)
      return NextResponse.json({ error: 'Bad payload' }, { status: 400 })
    }

    if (!validated.data.event.startsWith('fund_account.validation.')) {
      return NextResponse.json({ ok: true, ignored: true })
    }

    const result = parseWebhook(rawBody)
    
    const account = await prisma.vendorBankAccount.findUnique({
      where: { razorpayFavId: result.favId },
    })

    if (!account) {
      await logAudit({
        userId: 'system',
        action: 'bank_validation.webhook_orphan',
        entityType: 'VendorBankAccount',
        status: 'Success',
        metadata: { favId: result.favId, reason: 'Account not found' },
      })
      return NextResponse.json({ ok: true, orphan: true })
    }

    await applyValidationResult(account, result, 'webhook')

    return NextResponse.json({ ok: true })
  } catch (error: any) {
    console.error('Webhook processing error:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
