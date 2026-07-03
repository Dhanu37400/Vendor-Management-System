import type { SendOptions, VendorEventPayload } from './types'

export async function mockSendOracleErp(
  payload: VendorEventPayload,
  opts: SendOptions,
): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200))
  console.info('[oracle-erp:mock] delivered', {
    idempotencyKey: opts.idempotencyKey,
    eventType: payload.eventType,
    vendorId: payload.entityId,
  })
}
