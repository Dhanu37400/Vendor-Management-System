import type { OutboxEventType, Subscriber, SubscriberName } from './types'
import { sendOracleErp } from './oracle-erp'
import { sendKotaker } from './kotaker'

// Registry of downstream LOB subscribers. `enabled` is env-gated so a subscriber can be
// turned off without code changes. In development the mock fallback inside each adapter
// keeps deliveries flowing, so subscribers default to enabled there. `events` declares
// which event types each subscriber wants — see subscribersForEvent.
const isDev = process.env.NODE_ENV === 'development'

export const SUBSCRIBERS: Subscriber[] = [
  {
    name: 'ORACLE_ERP',
    enabled: isDev || process.env.ORACLE_ERP_ENABLED === 'true',
    events: ['VENDOR_CREATED', 'VENDOR_UPDATED'],
    send: sendOracleErp,
  },
  {
    name: 'KOTAKER',
    enabled: isDev || process.env.KOTAKER_ENABLED === 'true',
    events: ['VENDOR_CREATED', 'VENDOR_UPDATED'],
    send: sendKotaker,
  },
]

export function enabledSubscribers(): Subscriber[] {
  return SUBSCRIBERS.filter(s => s.enabled)
}

// Enabled subscribers that have opted in to the given event type. The outbox enqueues a
// delivery row only for these, so a specific event reaches only the subscribers targeting it.
export function subscribersForEvent(eventType: OutboxEventType): Subscriber[] {
  return SUBSCRIBERS.filter(s => s.enabled && s.events.includes(eventType))
}

export function getSubscriber(name: string): Subscriber | undefined {
  return SUBSCRIBERS.find(s => s.name === (name as SubscriberName))
}

export type { Subscriber, SubscriberName } from './types'
