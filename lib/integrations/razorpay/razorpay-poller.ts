import cron, { type ScheduledTask } from 'node-cron'
import { reconcilePendingValidations } from '@/lib/integrations/razorpay/razorpay-reconcile'

type PollerState = {
  task: ScheduledTask | null
  running: boolean
}

const globalForPoller = globalThis as unknown as { __razorpayPoller?: PollerState }

function getState(): PollerState {
  if (!globalForPoller.__razorpayPoller) {
    globalForPoller.__razorpayPoller = { task: null, running: false }
  }
  return globalForPoller.__razorpayPoller
}

export function startRazorpayPoller(): void {
  const state = getState()
  if (state.task) return

  if (process.env.RAZORPAY_POLL_ENABLED !== 'true') {
    console.info('[razorpay-poller] disabled (set RAZORPAY_POLL_ENABLED=true to enable)')
    return
  }

  const expr = process.env.RAZORPAY_POLL_CRON || '0 * * * * *'
  if (!cron.validate(expr)) {
    console.error(`[razorpay-poller] invalid cron expression: ${expr}`)
    return
  }

  state.task = cron.schedule(expr, async () => {
    if (state.running) return
    state.running = true
    const startedAt = Date.now()
    try {
      const summary = await reconcilePendingValidations()
      if (summary.scanned > 0) {
        console.info('[razorpay-poller] tick', { ...summary, ms: Date.now() - startedAt })
      }
    } catch (err) {
      console.error('[razorpay-poller] tick failed:', err)
    } finally {
      state.running = false
    }
  })

  console.info(`[razorpay-poller] started with cron='${expr}'`)
}

export function stopRazorpayPoller(): void {
  const state = getState()
  if (!state.task) return
  state.task.stop()
  state.task = null
  console.info('[razorpay-poller] stopped')
}
