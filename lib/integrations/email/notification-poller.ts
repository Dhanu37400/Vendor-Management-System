import cron, { type ScheduledTask } from 'node-cron'
import { dispatchPendingNotifications } from './notification-dispatcher'

type PollerState = {
  task: ScheduledTask | null
  running: boolean
}

const globalForPoller = globalThis as unknown as { __notificationPoller?: PollerState }

function getState(): PollerState {
  if (!globalForPoller.__notificationPoller) {
    globalForPoller.__notificationPoller = { task: null, running: false }
  }
  return globalForPoller.__notificationPoller
}

export function startNotificationPoller(): void {
  const state = getState()
  if (state.task) return

  if (process.env.NOTIFICATION_POLL_ENABLED !== 'true') {
    console.info('[notification-poller] disabled (set NOTIFICATION_POLL_ENABLED=true to enable)')
    return
  }

  const expr = process.env.NOTIFICATION_POLL_CRON || '0 * * * * *'
  if (!cron.validate(expr)) {
    console.error(`[notification-poller] invalid cron expression: ${expr}`)
    return
  }

  state.task = cron.schedule(expr, async () => {
    if (state.running) return
    state.running = true
    const startedAt = Date.now()
    try {
      const summary = await dispatchPendingNotifications()
      if (summary.claimed > 0 || summary.reaped > 0) {
        console.info('[notification-poller] tick', { ...summary, ms: Date.now() - startedAt })
      }
    } catch (err) {
      console.error('[notification-poller] tick failed:', err)
    } finally {
      state.running = false
    }
  })

  console.info(`[notification-poller] started with cron='${expr}'`)
}

export function stopNotificationPoller(): void {
  const state = getState()
  if (!state.task) return
  state.task.stop()
  state.task = null
  console.info('[notification-poller] stopped')
}
