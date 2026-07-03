import type { SendOptions, VendorEventPayload } from './types'
import { toKotakerVendor } from './kotaker-vendor-mapper'

export async function mockSendKotaker(
  payload: VendorEventPayload,
  opts: SendOptions,
): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200))
  // Exercise the mapper so the dev path surfaces the exact flat body we'd POST.
  const body = toKotakerVendor(payload.vendor)
  console.info('[kotaker:mock] delivered', {
    idempotencyKey: opts.idempotencyKey,
    eventType: payload.eventType,
    vendorId: payload.entityId,
    body,
  })
}
