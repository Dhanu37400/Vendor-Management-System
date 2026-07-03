import 'server-only'
import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import { mockSendEmail } from './email-service-mock'

/**
 * SMTP email integration. Pure-JS (nodemailer) — no native bindings, so the
 * Alpine/Linux Docker build is unaffected. nodemailer is declared in
 * `serverExternalPackages` (next.config.ts) so Next.js leaves it un-bundled.
 *
 * Like every other integration in this repo it has a mock sibling that
 * auto-engages in development or when SMTP is not configured, so the app runs
 * end-to-end without a real SMTP server.
 */

const SMTP_HOST = process.env.SMTP_HOST || ''
const SMTP_PORT = Number(process.env.SMTP_PORT || 587)
const SMTP_USER = process.env.SMTP_USER || ''
const SMTP_PASSWORD = process.env.SMTP_PASSWORD || ''
// `secure: true` => implicit TLS (port 465). false => STARTTLS upgrade (587).
const SMTP_SECURE = process.env.SMTP_SECURE === 'true'
const SMTP_FROM = process.env.SMTP_FROM || 'VMS <no-reply@vms.local>'

const USE_MOCK =
  process.env.NODE_ENV === 'development' ||
  process.env.USE_MOCK_EMAIL_API === 'true' ||
  !SMTP_HOST

const TIMEOUT_MS = 10_000

export interface EmailMessage {
  to: string
  subject: string
  text: string
  html: string
}

let transporter: Transporter | null = null

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_SECURE,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    })
  }
  return transporter
}

/** Low-level send. Throws on SMTP failure; callers decide whether to swallow. */
export async function sendEmail(message: EmailMessage): Promise<void> {
  if (USE_MOCK) {
    return mockSendEmail(message)
  }

  await getTransporter().sendMail({
    from: SMTP_FROM,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  })
}

