import 'server-only'
import type { EmailMessage } from './email-service'

/**
 * Mock SMTP transport. Auto-engages in development or when SMTP is not
 * configured (see USE_MOCK in email-service.ts). Logs the message instead of
 * delivering it so the invitation flow works end-to-end without a real server.
 */
export async function mockSendEmail(message: EmailMessage): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50))
  console.info('[email:mock] delivered', {
    to: message.to,
    subject: message.subject,
    text: message.text,
  })
}
