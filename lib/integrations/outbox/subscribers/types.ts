import type { VendorDetail } from '@/lib/repositories/vendor.repository'

export type OutboxEventType = 'VENDOR_CREATED' | 'VENDOR_UPDATED'

export type SubscriberName = 'ORACLE_ERP' | 'KOTAKER'

// The wire payload posted to each downstream LOB app.
export type VendorEventPayload = {
  eventType: OutboxEventType
  entityType: 'VENDOR'
  entityId: string
  vendor: VendorDetail
}

export type SendOptions = { idempotencyKey: string }

export type Subscriber = {
  name: SubscriberName
  enabled: boolean
  // Event types this subscriber wants. An event only produces a delivery row for a
  // subscriber whose `events` includes that type, so events can be targeted per subscriber.
  events: readonly OutboxEventType[]
  send: (payload: VendorEventPayload, opts: SendOptions) => Promise<void>
}
