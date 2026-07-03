/**
 * Pure builders for transactional/notification emails (workflow approvals + vendor
 * invitation). No DB / server-only deps so they can be unit-tested directly and reused by
 * both the inline sender (email-service) and the reliable notification outbox. The caller
 * resolves the recipient and any human label before calling these.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export type WorkflowNotificationType =
  | 'STEP_ASSIGNED'
  | 'WORKFLOW_COMPLETED'
  | 'WORKFLOW_REJECTED'

export interface WorkflowEmailContext {
  /** Workflow entity type. Only VENDOR_REGISTRATION is configured in this system. */
  entityType: string
  /** Human-readable subject of the workflow, e.g. the vendor business name. */
  entityLabel: string
  /** Step name — only for STEP_ASSIGNED. */
  stepName?: string
  /** Rejection comments — only for WORKFLOW_REJECTED. */
  comments?: string
  /** Link the recipient should follow to act / view. */
  actionUrl: string
}

export interface BuiltEmail {
  subject: string
  text: string
  html: string
}

// Only VENDOR_REGISTRATION workflows are configured in this system.
function entityNoun(entityType: string): string {
  return entityType === 'VENDOR_REGISTRATION' ? 'vendor registration' : 'request'
}

function shell(bodyHtml: string, actionLabel: string, actionUrl: string): string {
  const safeUrl = escapeHtml(actionUrl)
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1f2937">
    ${bodyHtml}
    <p>
      <a href="${safeUrl}"
         style="display:inline-block;padding:10px 18px;background:#dc2626;color:#ffffff;text-decoration:none;border-radius:6px">
        ${escapeHtml(actionLabel)}
      </a>
    </p>
    <p style="font-size:13px;color:#6b7280">Or copy this link into your browser:<br/>${safeUrl}</p>
    <p style="margin-top:24px">Kotak Vendor Management System</p>
  </div>`
}

export function buildWorkflowEmail(
  type: WorkflowNotificationType,
  ctx: WorkflowEmailContext,
): BuiltEmail {
  const noun = entityNoun(ctx.entityType)
  const label = ctx.entityLabel
  const safeLabel = escapeHtml(label)

  if (type === 'STEP_ASSIGNED') {
    const subject = `Action required: approval pending for ${noun} "${label}"`
    const text = [
      'Hello,',
      '',
      `A ${noun} ("${label}") is awaiting your approval${ctx.stepName ? ` at the "${ctx.stepName}" step` : ''}.`,
      'Please review and take action using the link below:',
      '',
      ctx.actionUrl,
      '',
      'Kotak Vendor Management System',
    ].join('\n')
    const html = shell(
      `<p>Hello,</p>
       <p>A ${noun} (<strong>${safeLabel}</strong>) is awaiting your approval${
        ctx.stepName ? ` at the <strong>${escapeHtml(ctx.stepName)}</strong> step` : ''
      }.</p>
       <p>Please review and take action using the link below:</p>`,
      'Review & Approve',
      ctx.actionUrl,
    )
    return { subject, text, html }
  }

  if (type === 'WORKFLOW_COMPLETED') {
    const subject = `Approved: your ${noun} "${label}" has been approved`
    const text = [
      'Hello,',
      '',
      `Your ${noun} ("${label}") has completed all approvals and is now approved.`,
      '',
      ctx.actionUrl,
      '',
      'Kotak Vendor Management System',
    ].join('\n')
    const html = shell(
      `<p>Hello,</p>
       <p>Your ${noun} (<strong>${safeLabel}</strong>) has completed all approvals and is now <strong>approved</strong>.</p>`,
      'View Details',
      ctx.actionUrl,
    )
    return { subject, text, html }
  }

  // WORKFLOW_REJECTED
  const subject = `Rejected: your ${noun} "${label}" was rejected`
  const reasonLine = ctx.comments ? `Reason: ${ctx.comments}` : ''
  const text = [
    'Hello,',
    '',
    `Your ${noun} ("${label}") has been rejected.`,
    reasonLine,
    '',
    ctx.actionUrl,
    '',
    'Kotak Vendor Management System',
  ]
    .filter((line, i) => !(i === 3 && line === ''))
    .join('\n')
  const html = shell(
    `<p>Hello,</p>
     <p>Your ${noun} (<strong>${safeLabel}</strong>) has been <strong>rejected</strong>.</p>
     ${ctx.comments ? `<p style="font-size:13px;color:#6b7280">Reason: ${escapeHtml(ctx.comments)}</p>` : ''}`,
    'View Details',
    ctx.actionUrl,
  )
  return { subject, text, html }
}

/**
 * Builds the vendor self-registration invitation email (subject + bodies). Link is valid for
 * the invitation TTL (7 days, see vendor.service). Used by enqueueVendorInvitationNotification
 * for reliable outbox delivery.
 */
export function buildVendorInvitationEmail(
  params: { businessName: string; invitationUrl: string },
): BuiltEmail {
  const { businessName, invitationUrl } = params
  const safeName = escapeHtml(businessName)
  const safeUrl = escapeHtml(invitationUrl)

  const subject = 'You have been invited to register on the Kotak Vendor Management System'

  const text = [
    `Hello ${businessName},`,
    '',
    'You have been invited to complete your vendor registration with Kotak.',
    'Please use the secure link below to provide your details:',
    '',
    invitationUrl,
    '',
    'This link will expire in 7 days. If you did not expect this invitation, you can ignore this email.',
    '',
    'Kotak Vendor Management System',
  ].join('\n')

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1f2937">
    <p>Hello ${safeName},</p>
    <p>You have been invited to complete your vendor registration with Kotak.</p>
    <p>Please use the secure link below to provide your details:</p>
    <p>
      <a href="${safeUrl}"
         style="display:inline-block;padding:10px 18px;background:#dc2626;color:#ffffff;text-decoration:none;border-radius:6px">
        Complete Registration
      </a>
    </p>
    <p style="font-size:13px;color:#6b7280">Or copy this link into your browser:<br/>${safeUrl}</p>
    <p style="font-size:13px;color:#6b7280">This link will expire in 7 days. If you did not expect this invitation, you can ignore this email.</p>
    <p style="margin-top:24px">Kotak Vendor Management System</p>
  </div>`

  return { subject, text, html }
}

/**
 * Builds the "vendor has submitted self-registration" email sent to the initiator (the
 * employee who invited the vendor), prompting them to review the submission.
 */
export function buildVendorSubmittedEmail(
  params: { businessName: string; reviewUrl: string },
): BuiltEmail {
  const { businessName, reviewUrl } = params
  const safeName = escapeHtml(businessName)

  const subject = `Review required: "${businessName}" has submitted their vendor registration`

  const text = [
    'Hello,',
    '',
    `The vendor "${businessName}" has completed their self-registration and is awaiting your review.`,
    'Please review the submission using the link below:',
    '',
    reviewUrl,
    '',
    'Kotak Vendor Management System',
  ].join('\n')

  const html = shell(
    `<p>Hello,</p>
     <p>The vendor (<strong>${safeName}</strong>) has completed their self-registration and is awaiting your review.</p>
     <p>Please review the submission using the link below:</p>`,
    'Review Submission',
    reviewUrl,
  )

  return { subject, text, html }
}
