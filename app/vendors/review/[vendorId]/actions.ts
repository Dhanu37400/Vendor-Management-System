'use server'

import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

export async function requestChanges(vendorId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) {
    redirect('/api/auth/signin')
  }

  const comments = formData.get('comments') as string

  if (!comments || comments.trim().length === 0) {
    redirect(`/vendors/review/${vendorId}?error=${encodeURIComponent('Comments are required')}`)
  }

  try {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { user: true }
    })

    if (!vendor || vendor.status !== VENDOR_STATUS.PENDING_REVIEW) {
      redirect(`/vendors/review/${vendorId}?error=${encodeURIComponent('Vendor not found or not pending review')}`)
    }

    // Log the change request
    await logAudit({
      userId: session.user.id,
      action: AuditAction.Update,
      entityType: AuditEntity.Vendor,
      entityId: vendorId,
      newValues: { action: 'CHANGES_REQUESTED', comments },
      status: AuditStatus.Success
    })

    // Send notification to vendor
    console.log('📧 Notification: Changes requested for vendor')
    console.log(`   Vendor: ${vendor.businessName}`)
    console.log(`   Vendor Email: ${vendor.user?.email}`)
    console.log(`   Comments: ${comments}`)
    console.log(`   Requested by: ${session.user.email}`)

    redirect(`/vendors/review/${vendorId}?success=changes_requested`)
  } catch (error) {
    console.error('Failed to request changes:', error)
    redirect(`/vendors/review/${vendorId}?error=${encodeURIComponent('Failed to request changes')}`)
  }
}

export async function submitForApproval(vendorId: string) {
  const session = await auth()
  if (!session?.user?.id) {
    redirect('/api/auth/signin')
  }

  try {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { user: true }
    })

    if (!vendor || vendor.status !== VENDOR_STATUS.PENDING_REVIEW) {
      redirect(`/vendors/review/${vendorId}?error=${encodeURIComponent('Vendor not found or not pending review')}`)
    }

    // Update vendor status to Submitted and initiate workflow
    // (initiateWorkflow sets workflowStatus = IN_PROGRESS)
    await prisma.vendor.update({
      where: { id: vendorId },
      data: {
        status: VENDOR_STATUS.SUBMITTED,
      }
    })

    // Initiate approval workflow
    await initiateWorkflow({
      entityType: 'VENDOR_REGISTRATION',
      entityId: vendorId,
      createdBy: session.user.id
    })

    // Log the submission
    await logAudit({
      userId: session.user.id,
      action: AuditAction.Update,
      entityType: AuditEntity.Vendor,
      entityId: vendorId,
      newValues: {
        action: 'SUBMITTED_FOR_APPROVAL',
        status: VENDOR_STATUS.SUBMITTED,
      },
      status: AuditStatus.Success
    })

    // Send notification to vendor
    console.log('📧 Notification: Vendor submitted for approval')
    console.log(`   Vendor: ${vendor.businessName}`)
    console.log(`   Vendor Email: ${vendor.user?.email}`)
    console.log(`   Submitted by: ${session.user.email}`)
    console.log(`   Next: Approval workflow initiated`)

    redirect(`/vendors/${vendorId}?success=submitted_for_approval`)
  } catch (error) {
    console.error('Failed to submit for approval:', error)
    redirect(`/vendors/review/${vendorId}?error=${encodeURIComponent('Failed to submit for approval')}`)
  }
}
