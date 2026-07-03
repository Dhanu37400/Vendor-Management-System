export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { startRazorpayPoller } = await import('@/lib/integrations/razorpay/razorpay-poller')
  startRazorpayPoller()

  const { startOutboxPoller } = await import('@/lib/integrations/outbox/outbox-poller')
  startOutboxPoller()

  const { startNotificationPoller } = await import('@/lib/integrations/email/notification-poller')
  startNotificationPoller()
}
