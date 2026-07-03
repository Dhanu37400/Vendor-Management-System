import cron, { type ScheduledTask } from 'node-cron'
import { dispatchPendingDeliveries } from '@/lib/integrations/outbox/outbox-dispatcher'

type PollerState = {
  task: ScheduledTask | null
  running: boolean
}

const globalForPoller = globalThis as unknown as { __outboxPoller?: PollerState }

function getState(): PollerState {
  if (!globalForPoller.__outboxPoller) {
    globalForPoller.__outboxPoller = { task: null, running: false }
  }
  return globalForPoller.__outboxPoller
}

export function startOutboxPoller(): void {
  const state = getState()
  if (state.task) return

  if (process.env.OUTBOX_POLL_ENABLED !== 'true') {
    console.info('[outbox-poller] disabled (set OUTBOX_POLL_ENABLED=true to enable)')
    return
  }

  const expr = process.env.OUTBOX_POLL_CRON || '0 * * * * *'
  if (!cron.validate(expr)) {
    console.error(`[outbox-poller] invalid cron expression: ${expr}`)
    return
  }

  state.task = cron.schedule(expr, async () => {
    if (state.running) return
    state.running = true
    const startedAt = Date.now()
    try {
      const summary = await dispatchPendingDeliveries()
      if (summary.claimed > 0 || summary.reaped > 0) {
        console.info('[outbox-poller] tick', { ...summary, ms: Date.now() - startedAt })
      }
    } catch (err) {
      console.error('[outbox-poller] tick failed:', err)
    } finally {
      state.running = false
    }
  })

  console.info(`[outbox-poller] started with cron='${expr}'`)
}

export function stopOutboxPoller(): void {
  const state = getState()
  if (!state.task) return
  state.task.stop()
  state.task = null
  console.info('[outbox-poller] stopped')
}
