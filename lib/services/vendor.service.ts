import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import type { VendorInvitation } from '@prisma/client'
import {
  vendorRepository,
  type VendorDetail,
} from '@/lib/repositories/vendor.repository'
import {
  approvalWorkflowRepository,
  type ApprovalWorkflowDetail,
} from '@/lib/repositories/approval-workflow.repository'
import { auditLogRepository } from '@/lib/repositories/audit-log.repository'
import { userRepository } from '@/lib/repositories/user.repository'
import { vendorInvitationRepository } from '@/lib/repositories/vendor-invitation.repository'
import { documentTypeRepository } from '@/lib/repositories/document-type.repository'
import type { VendorDiff } from '@/lib/vendor/vendor-diff'
import { panEntityService } from '@/lib/services/pan-entity.service'
import { logAudit } from '@/lib/audit'
import { AuditAction, AuditEntity, AuditStatus } from '@/types/audit-log.types'
import { initiateWorkflow } from '@/lib/workflow/workflow-engine'
import { extractPANFromGST } from '@/lib/utils/gst'
import {
  enqueueVendorInvitationNotification,
  enqueueVendorSubmittedNotification,
} from '@/lib/integrations/email/notification-service'
import {
  computeRiskScore,
  getRiskConfig,
  type RiskAnswers,
  type RiskCategory,
} from '@/lib/risk/risk-categorization'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/services/errors'
import { computeVendorDiff } from '@/lib/vendor/vendor-diff'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'
import { VENDOR_INVITATION_STATUS } from '@/lib/vendor/vendor-invitation-status'
import type { IncomingBankAccount } from '@/lib/utils/vendor-wizard-form-parsing'
import type {
  ActorContext,
  VendorCreateDTO,
  VendorCreatedResult,
  VendorInviteFromGSTDTO,
  VendorInvitationCreatedResult,
  VendorUpdateDTO,
  VendorUpdateResult,
  VendorActivateDTO,
  VendorActivateResult,
  VendorReviewUpdateDTO,
  VendorReviewUpdateResult,
  VendorSelfRegistrationDTO,
  VendorSelfRegistrationResult,
} from '@/lib/dto/vendor'
import type {
  BulkDeactivateRow,
  BulkDeactivateSummary,
  BulkDeactivatedVendor,
  BulkSkippedVendor,
  BulkDeactivateError,
} from '@/lib/dto/vendor-bulk-deactivation.dto'

export type VendorDetailView = {
  vendor: VendorDetail | null
  workflows: ApprovalWorkflowDetail[]
  pendingUpdateDiff:
    | { diff: VendorDiff; submittedBy: string; submittedAt: Date }
    | null
}

type DraftVendorForRegistration = NonNullable<
  Awaited<ReturnType<typeof vendorRepository.findForUpdateForm>>
>

export type DraftFetchResult =
  | { ok: true; invitation: VendorInvitation; vendor: DraftVendorForRegistration }
  | {
      ok: false
      kind:
        | 'invalid_token'
        | 'missing_gst'
        | 'no_vendor_id'
        | 'draft_not_found'
        | 'already_submitted'
      reason?: string
    }

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type ListVendorsByStatusQuery = {
  status: string
  initiatorId: string
  page: number
  pageSize: number
}

export type ListVendorsQuery = {
  searchTerm: string
  status?: string
  page: number
  pageSize: number
}

type ResolvedRiskAssessment = {
  riskTotalScore: number | null
  riskCategory: RiskCategory | null
  riskConfigVersion: number | null
}

/**
 * Server-authoritative risk score + category. Never trust the client's preview.
 * Returns nulls when no answers were provided; throws when answers are incomplete.
 */
function resolveRiskAssessment(
  riskAnswers: RiskAnswers | undefined,
): ResolvedRiskAssessment {
  if (!riskAnswers) {
    return { riskTotalScore: null, riskCategory: null, riskConfigVersion: null }
  }
  const computed = computeRiskScore(riskAnswers)
  if (!computed.isComplete) {
    throw new ValidationError('All risk questions must be answered')
  }
  return {
    riskTotalScore: computed.score,
    riskCategory: computed.category,
    riskConfigVersion: getRiskConfig().version,
  }
}

export const vendorService = {
  listRegistrationDocumentTypes: () =>
    documentTypeRepository.listVendorRegistrationDocumentTypes(),

  async listForAdmin(query: ListVendorsQuery) {
    const filters: Prisma.VendorWhereInput[] = []
    if (query.searchTerm) {
      filters.push({
        OR: [
          { businessName: { contains: query.searchTerm, mode: 'insensitive' } },
          { gstNumber: { contains: query.searchTerm, mode: 'insensitive' } },
          { status: { contains: query.searchTerm, mode: 'insensitive' } },
        ],
      })
    }
    if (query.status) {
      filters.push({ status: query.status })
    }
    const where: Prisma.VendorWhereInput = filters.length ? { AND: filters } : {}

    const skip = (query.page - 1) * query.pageSize

    const [vendors, total] = await Promise.all([
      vendorRepository.findManyWithPanAndCounts(where, { skip, take: query.pageSize }),
      vendorRepository.count(where),
    ])

    return {
      vendors,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      currentPage: query.page,
      pageSize: query.pageSize,
    }
  },

  async listByStatusWithLatestCompletedInvitation(query: ListVendorsByStatusQuery) {
    const skip = (query.page - 1) * query.pageSize

    const [vendors, total] = await Promise.all([
      vendorRepository.findManyByStatusWithLatestCompletedInvitation(query.status, query.initiatorId, {
        skip,
        take: query.pageSize,
      }),
      vendorRepository.countByStatus(query.status, query.initiatorId),
    ])

    return {
      vendors,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      currentPage: query.page,
      pageSize: query.pageSize,
    }
  },

  async getDetailViewData(vendorId: string): Promise<VendorDetailView> {
    const [vendor, workflows, pendingUpdateAudit] = await Promise.all([
      vendorRepository.findDetailById(vendorId),
      approvalWorkflowRepository.findManyByEntity({
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendorId,
      }),
      auditLogRepository.findLatestPendingVendorUpdate(vendorId),
    ])

    const pendingUpdateDiff =
      pendingUpdateAudit && pendingUpdateAudit.newValues
        ? {
            diff: pendingUpdateAudit.newValues as unknown as VendorDiff,
            submittedBy:
              pendingUpdateAudit.user?.name ??
              pendingUpdateAudit.user?.email ??
              'Unknown',
            submittedAt: pendingUpdateAudit.createdAt,
          }
        : null

    return { vendor, workflows, pendingUpdateDiff }
  },

  async inviteFromGST(
    dto: VendorInviteFromGSTDTO,
    actor: ActorContext,
  ): Promise<VendorInvitationCreatedResult> {
    if (await vendorRepository.findByGstNumber(dto.gstNumber)) {
      throw new ConflictError('This GST number is already registered.')
    }
    if (await userRepository.findByEmail(dto.invitationEmail)) {
      throw new ConflictError('This email is already in use by another user.')
    }
    if (await vendorInvitationRepository.findActivePendingByEmail(dto.invitationEmail)) {
      throw new ConflictError('An active invitation already exists for this email.')
    }

    // panEntityService.findOrCreate uses module-scope prisma (not tx). PanEntity has no FK
    // to Vendor and panNumber is unique, so a stranded row from a rolled-back tx is harmless.
    const panEntity = await panEntityService.findOrCreate(dto.panNumber, dto.gstLegalName)

    try {
      const { vendor, invitation, invitationUrl } = await prisma.$transaction(async (tx) => {
        const createdVendor = await vendorRepository.createWithProfile(
          {
            vendor: {
              initiatorId: actor.userId,
              panEntityId: panEntity.id,
              businessName: dto.gstLegalName,
              panNumber: dto.panNumber,
              panHolderName: dto.gstLegalName,
              gstNumber: dto.gstNumber,
              gstLegalName: dto.gstLegalName,
              gstTradeName: dto.gstTradeName || null,
              gstStatus: dto.gstStatus,
              gstRegistrationDate: new Date(dto.gstRegistrationDate),
              gstLastVerified: new Date(),
              gstBusinessType: dto.gstBusinessType,
              gstAddress: dto.gstAddress,
              gstCity: dto.gstCity,
              gstState: dto.gstState,
              gstPincode: dto.gstPincode,
              gstVerified: true,
              isGstCorporateTaxpayer: dto.isGstCorporateTaxpayer,
              isRegisteredMsme: dto.isRegisteredMsme,
              msmeNumber: dto.msmeRegistrationNumber || null,
              msmeType: dto.msmeType || null,
              website: dto.website || null,
              status: VENDOR_STATUS.DRAFT,
              workflowStatus: null,
            },
            profile: {
              companyEmail: dto.companyEmail,
              companyPhone: dto.companyPhone,
              customerContact: dto.customerContact,
              businessAddress: dto.businessAddress || null,
              businessCity: dto.businessCity || null,
              businessState: dto.businessState || null,
              businessPostalCode: dto.businessPostalCode || null,
              paygroup: null,
              paymentFrequency: null,
              natureOfExperience: null,
              eInvoice: null,
              isExistingKotakVendor: null,
              kotakGroupCompanyId: null,
              isRelatedToBroker: null,
              isRelatedToEmployee: null,
              backgroundChecksPerformed: null,
              isVendorReferred: null,
            },
          },
          tx,
        )

        const createdInvitation = await vendorInvitationRepository.createForVendor(
          {
            email: dto.invitationEmail,
            vendorId: createdVendor.id,
            status: VENDOR_INVITATION_STATUS.PENDING,
            expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
            createdBy: actor.userId,
            gstNumber: dto.gstNumber,
            gstLegalName: dto.gstLegalName,
            gstTradeName: dto.gstTradeName || null,
            gstStatus: dto.gstStatus,
            gstRegistrationDate: new Date(dto.gstRegistrationDate),
            gstBusinessType: dto.gstBusinessType,
            gstAddress: dto.gstAddress,
            gstCity: dto.gstCity,
            gstState: dto.gstState,
            gstPincode: dto.gstPincode,
            gstVerified: true,
            gstVerifiedAt: new Date(),
          },
          tx,
        )

        // Enqueue the invitation email in the SAME transaction as the vendor + invitation
        // so it commits atomically and can never be lost; the notification poller delivers
        // it reliably with retries/backoff (NotificationDelivered/Failed are audited there).
        const url = `${process.env.NEXTAUTH_URL}/vendor-registration/${createdInvitation.token}`
        await enqueueVendorInvitationNotification(tx, {
          vendorId: createdVendor.id,
          recipient: dto.invitationEmail,
          businessName: dto.gstLegalName,
          invitationUrl: url,
          createdBy: actor.userId,
        })

        return { vendor: createdVendor, invitation: createdInvitation, invitationUrl: url }
      })

      await logAudit({
        userId: actor.userId,
        action: AuditAction.InviteVendor,
        entityType: AuditEntity.Vendor,
        entityId: vendor.id,
        status: AuditStatus.Success,
        metadata: {
          gstNumber: dto.gstNumber,
          invitationEmail: dto.invitationEmail,
          invitationId: invitation.id,
          panNumber: dto.panNumber,
          invitationEmailQueued: true,
        },
      })

      console.log(`[invite] vendor=${vendor.id} email=${dto.invitationEmail} url=${invitationUrl}`)

      return {
        vendorId: vendor.id,
        invitationId: invitation.id,
        invitationUrl,
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create invitation'
      console.error('[inviteFromGST]', err)
      await logAudit({
        userId: actor.userId,
        action: AuditAction.InviteVendor,
        entityType: AuditEntity.Vendor,
        status: AuditStatus.Failure,
        metadata: { error: message },
      })
      throw err
    }
  },

  async createByEmployee(
    dto: VendorCreateDTO,
    actor: ActorContext,
  ): Promise<VendorCreatedResult> {
    const riskAnswers = dto.riskAssessmentAnswers as RiskAnswers | undefined
    const { riskTotalScore, riskCategory, riskConfigVersion } =
      resolveRiskAssessment(riskAnswers)

    let panExtractionMethod = 'manual'
    const panHolderName = dto.gstLegalName || dto.businessName
    let panNumber = dto.panNumber

    if (dto.gstVerified && dto.gstNumber) {
      const derivedPAN = extractPANFromGST(dto.gstNumber)
      if (derivedPAN) {
        panNumber = derivedPAN
        panExtractionMethod = 'gst_derived'
        console.log('✅ PAN derived from GST:', { gst: dto.gstNumber, pan: derivedPAN, holder: panHolderName })
      } else {
        console.warn('⚠️ PAN extraction failed for verified GST:', dto.gstNumber)
      }
    }

    const panEntity = await panEntityService.findOrCreate(panNumber, panHolderName)

    try {
      const vendor = await prisma.$transaction(async (tx) => {
        const createdVendor = await vendorRepository.createWithProfile(
          {
            vendor: {
              initiatorId: actor.userId,
              panEntityId: panEntity.id,
              businessName: dto.businessName,
              natureOfBusiness: dto.natureOfBusiness,
              gstNumber: dto.gstNumber || null,
              gstLegalName: dto.gstLegalName || null,
              gstTradeName: dto.gstTradeName || null,
              gstStatus: dto.gstStatus || null,
              gstRegistrationDate: dto.gstRegistrationDate
                ? new Date(dto.gstRegistrationDate)
                : null,
              gstBusinessType: dto.gstBusinessType || null,
              gstAddress: dto.gstAddress || null,
              gstCity: dto.gstCity || null,
              gstState: dto.gstState || null,
              gstPincode: dto.gstPincode || null,
              gstVerified: dto.gstVerified ?? false,
              isGstCorporateTaxpayer: dto.isGstCorporateTaxpayer,
              website: dto.website || null,
              isRegisteredMsme: dto.isRegisteredMsme,
              msmeNumber: dto.msmeRegistrationNumber || dto.msmeNumber || null,
              msmeType: dto.msmeType || null,
              panNumber,
              panHolderName,
              status: VENDOR_STATUS.SUBMITTED,
              workflowStatus: null,
            },
            profile: {
              paymentFrequency: dto.paymentFrequency,
              paygroup: dto.paygroup,
              natureOfExperience: dto.natureOfExperience,
              eInvoice: dto.eInvoice,

              businessAddress: dto.businessAddress || null,
              businessCity: dto.businessCity || null,
              businessState: dto.businessState || null,
              businessPostalCode: dto.businessPostalCode || null,
              companyEmail: dto.companyEmail,
              companyPhone: dto.companyPhone,
              customerContact: dto.customerContact,

              isExistingKotakVendor: dto.isExistingKotakVendor,
              kotakGroupCompanyId: dto.kotakGroupCompanyId || null,
              isRelatedToBroker: dto.isRelatedToBroker,
              brokerId: dto.brokerId || null,
              brokerName: dto.brokerName || null,
              isRelatedToEmployee: dto.isRelatedToEmployee,
              relatedEmployeeId: dto.relatedEmployeeId || null,
              relatedEmployeeName: dto.relatedEmployeeName || null,
              backgroundChecksPerformed: dto.backgroundChecksPerformed,
              backgroundChecksRemarks: dto.backgroundChecksRemarks,
              isVendorReferred: dto.isVendorReferred,
              referredByEmployeeId: dto.referredByEmployeeId || null,
              referredByEmployeeName: dto.referredByEmployeeName || null,
              reasonForVendorSelection: dto.reasonForVendorSelection,

              riskAssessmentAnswers: (riskAnswers ?? Prisma.JsonNull) as
                | Prisma.InputJsonValue
                | typeof Prisma.JsonNull,
              riskTotalScore,
              riskCategory,
              riskConfigVersion,
            },
          },
          tx,
        )

        await vendorRepository.createContacts(createdVendor.id, dto.contacts, tx)
        await vendorRepository.createBankAccounts(createdVendor.id, dto.bankAccounts, tx)

        if (dto.documents && dto.documents.length > 0) {
          await vendorRepository.createDocuments(
            createdVendor.id,
            dto.documents,
            actor.userId,
            tx,
          )
        }

        return createdVendor
      })

      await initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendor.id,
        createdBy: actor.userId,
      })

      const bankAccountsCount = await vendorRepository.countBankAccounts(vendor.id)

      await logAudit({
        userId: actor.userId,
        action: AuditAction.Create,
        entityType: AuditEntity.Vendor,
        entityId: vendor.id,
        status: AuditStatus.Success,
        metadata: {
          createdBy: 'EMPLOYEE',
          businessName: vendor.businessName,
          workflowInitiated: true,
          panExtractionMethod,
          gstVerified: dto.gstVerified ?? false,
          documentCount: dto.documents?.length ?? 0,
          bankAccountsCount,
          riskCategory,
          riskTotalScore,
          riskConfigVersion,
        },
      })

      console.log('✅ Vendor created by employee:', {
        vendorId: vendor.id,
        businessName: vendor.businessName,
        createdBy: actor.userId,
        status: VENDOR_STATUS.SUBMITTED,
        workflowInitiated: true,
      })

      return { vendorId: vendor.id, businessName: vendor.businessName }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create vendor'
      console.error('Vendor creation failed:', err)
      await logAudit({
        userId: actor.userId,
        action: AuditAction.Create,
        entityType: AuditEntity.Vendor,
        status: AuditStatus.Failure,
        metadata: { error: message },
      })
      throw err
    }
  },

  async getVendorForReviewForm(vendorId: string) {
    const vendor = await vendorRepository.findForUpdateForm(vendorId)
    if (!vendor) throw new NotFoundError('Vendor not found')
    if (vendor.status !== VENDOR_STATUS.PENDING_REVIEW) {
      throw new ConflictError('Vendor is no longer pending review')
    }
    return vendor
  },

  async submitVendorReviewUpdate(
    vendorId: string,
    dto: VendorReviewUpdateDTO,
    actor: ActorContext,
  ): Promise<VendorReviewUpdateResult> {
    const snapshot = await vendorRepository.findForUpdateForm(vendorId)
    if (!snapshot) throw new NotFoundError('Vendor not found')
    if (snapshot.status !== VENDOR_STATUS.PENDING_REVIEW) {
      throw new ConflictError('Vendor is no longer pending review')
    }

    const riskAnswers = dto.riskAssessmentAnswers as RiskAnswers | undefined
    const { riskTotalScore, riskCategory, riskConfigVersion } =
      resolveRiskAssessment(riskAnswers)

    try {
      // In the review flow the internal user only fills "Other Details" (step 5) and
      // "Risk Categorization" (step 7); steps 1-4 are read-only. So we persist only those
      // fields plus the status transition, leaving the vendor-provided tax/bank/document/
      // contact data untouched (rewriting it would reset IDs, verification timestamps, and
      // document provenance).
      await prisma.$transaction(async (tx) => {
        await vendorRepository.updateCore(
          vendorId,
          { status: VENDOR_STATUS.SUBMITTED },
          tx,
        )

        await vendorRepository.updateProfile(
          vendorId,
          {
            paymentFrequency: dto.paymentFrequency,
            isExistingKotakVendor: dto.isExistingKotakVendor,
            kotakGroupCompanyId: dto.kotakGroupCompanyId || null,
            isRelatedToBroker: dto.isRelatedToBroker,
            brokerId: dto.brokerId || null,
            brokerName: dto.brokerName || null,
            isRelatedToEmployee: dto.isRelatedToEmployee,
            relatedEmployeeId: dto.relatedEmployeeId || null,
            relatedEmployeeName: dto.relatedEmployeeName || null,
            backgroundChecksPerformed: dto.backgroundChecksPerformed,
            backgroundChecksRemarks: dto.backgroundChecksRemarks,
            isVendorReferred: dto.isVendorReferred,
            referredByEmployeeId: dto.referredByEmployeeId || null,
            referredByEmployeeName: dto.referredByEmployeeName || null,
            reasonForVendorSelection: dto.reasonForVendorSelection,

            riskAssessmentAnswers: (riskAnswers ?? Prisma.JsonNull) as
              | Prisma.InputJsonValue
              | typeof Prisma.JsonNull,
            riskTotalScore,
            riskCategory,
            riskConfigVersion,
          },
          tx,
        )
      })

      await initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendorId,
        createdBy: actor.userId,
      })

      await logAudit({
        userId: actor.userId,
        action: AuditAction.ReviewAndSubmit,
        entityType: AuditEntity.Vendor,
        entityId: vendorId,
        status: AuditStatus.Success,
        metadata: {
          reviewedBy: 'EMPLOYEE',
          submittedForApproval: true,
          businessName: snapshot.businessName,
          riskCategory,
          riskTotalScore,
          riskConfigVersion,
        },
      })

      return { vendorId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit vendor'
      console.error('Vendor review-submit failed:', err)
      await logAudit({
        userId: actor.userId,
        action: AuditAction.ReviewAndSubmit,
        entityType: AuditEntity.Vendor,
        entityId: vendorId,
        status: AuditStatus.Failure,
        metadata: { error: message },
      })
      throw err
    }
  },

  async getDraftVendorForRegistration(token: string): Promise<DraftFetchResult> {
    const invitation = await vendorInvitationRepository.findByToken(token)
    if (!invitation) return { ok: false, kind: 'invalid_token', reason: 'Invalid token' }
    if (invitation.status === VENDOR_INVITATION_STATUS.COMPLETED) {
      return { ok: false, kind: 'invalid_token', reason: 'Form already submitted' }
    }
    if (invitation.expiresAt < new Date()) {
      return { ok: false, kind: 'invalid_token', reason: 'Token expired' }
    }

    if (!invitation.gstVerified || !invitation.gstNumber) {
      return { ok: false, kind: 'missing_gst' }
    }
    if (!invitation.vendorId) {
      return { ok: false, kind: 'no_vendor_id' }
    }

    const vendor = await vendorRepository.findForUpdateForm(invitation.vendorId)
    if (!vendor || !vendor.profile) {
      return { ok: false, kind: 'draft_not_found' }
    }
    if (vendor.status !== VENDOR_STATUS.DRAFT) {
      return { ok: false, kind: 'already_submitted' }
    }

    return { ok: true, invitation, vendor }
  },

  async submitSelfRegistration(
    token: string,
    dto: VendorSelfRegistrationDTO,
  ): Promise<VendorSelfRegistrationResult> {
    const fetch = await vendorService.getDraftVendorForRegistration(token)
    if (!fetch.ok) {
      if (fetch.kind === 'invalid_token') {
        throw new NotFoundError(fetch.reason || 'Invalid token')
      }
      if (fetch.kind === 'missing_gst' || fetch.kind === 'no_vendor_id') {
        throw new ConflictError('Invalid invitation')
      }
      if (fetch.kind === 'draft_not_found') {
        throw new ConflictError('Draft vendor not found')
      }
      throw new ConflictError('This vendor registration was already submitted')
    }
    const { invitation, vendor: draft } = fetch

    let createdVendorId: string | null = null

    try {
      const result = await prisma.$transaction(async (tx) => {
        await vendorRepository.updateCore(
          draft.id,
          {
            natureOfBusiness: dto.natureOfBusiness,
            isRegisteredMsme: dto.isRegisteredMsme,
            msmeNumber: dto.isRegisteredMsme ? dto.msmeRegistrationNumber || null : null,
            msmeType: dto.isRegisteredMsme ? dto.msmeType || null : null,
            status: VENDOR_STATUS.PENDING_REVIEW,
            workflowStatus: null,
          },
          tx,
        )

        await vendorRepository.updateProfile(
          draft.id,
          {
            paygroup: dto.paygroup,
            natureOfExperience: dto.natureOfExperience,
            eInvoice: dto.eInvoice,
          },
          tx,
        )

        await vendorRepository.createContacts(
          draft.id,
          [
            {
              contactName: draft.profile!.customerContact!,
              email: draft.profile!.companyEmail!,
              phoneNumber: draft.profile!.companyPhone!,
              isPrimary: true,
            },
          ],
          tx,
        )

        await vendorRepository.createBankAccounts(draft.id, dto.bankAccounts, tx)

        if (dto.documents && dto.documents.length > 0) {
          await vendorRepository.createDocuments(draft.id, dto.documents, draft.initiatorId, tx)
        }

        await vendorInvitationRepository.markCompleted(token, tx)

        // Notify the initiator (the employee who invited this vendor) that the vendor has
        // completed self-registration and is awaiting their review — enqueued in the same
        // transaction so it commits atomically and is delivered reliably by the poller.
        if (invitation.createdBy) {
          await enqueueVendorSubmittedNotification(tx, {
            vendorId: draft.id,
            initiatorUserId: invitation.createdBy,
            businessName: draft.businessName,
            reviewUrl: `${process.env.NEXTAUTH_URL}/vendors/review/${draft.id}`,
            createdBy: invitation.createdBy,
          })
        }

        return { vendorId: draft.id, businessName: draft.businessName }
      })

      createdVendorId = result.vendorId

      await logAudit({
        userId: invitation.createdBy,
        action: AuditAction.SelfRegister,
        entityType: AuditEntity.Vendor,
        entityId: result.vendorId,
        status: AuditStatus.Success,
        metadata: {
          submittedBy: 'VENDOR_SELF',
          businessName: result.businessName,
          awaitingEmployeeReview: true,
          documentCount: dto.documents?.length ?? 0,
          bankAccountsCount: dto.bankAccounts.length,
        },
      })

      // Deliberately NO initiateWorkflow — employee triggers it from /vendors/review/[vendorId].
      console.log('📧 Vendor submission ready for employee review:', {
        vendorId: result.vendorId,
        businessName: result.businessName,
        invitedBy: invitation.createdBy,
      })

      return { vendorId: result.vendorId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please try again.'
      console.error('Registration failed:', err)
      if (createdVendorId) {
        await logAudit({
          userId: invitation.createdBy,
          action: AuditAction.SelfRegister,
          entityType: AuditEntity.Vendor,
          entityId: createdVendorId,
          status: AuditStatus.Failure,
          metadata: { error: message },
        })
      }
      throw err
    }
  },

  /**
   * Persists an in-progress snapshot of the vendor self-registration wizard so the
   * vendor can close the tab and resume later via the same invitation link. Stores the
   * raw wizard formData as a JSON blob on the draft's profile — NO status change, NO
   * invitation completion, NO bank/document row writes. Partial/unverified data is
   * accepted on purpose; full validation only happens at final submit.
   */
  async saveSelfRegistrationDraft(
    token: string,
    snapshot: Record<string, unknown>,
  ): Promise<{ vendorId: string }> {
    const fetch = await vendorService.getDraftVendorForRegistration(token)
    if (!fetch.ok) {
      if (fetch.kind === 'invalid_token') {
        throw new NotFoundError(fetch.reason || 'Invalid token')
      }
      if (fetch.kind === 'missing_gst' || fetch.kind === 'no_vendor_id') {
        throw new ConflictError('Invalid invitation')
      }
      if (fetch.kind === 'draft_not_found') {
        throw new ConflictError('Draft vendor not found')
      }
      throw new ConflictError('This vendor registration was already submitted')
    }
    const { invitation, vendor: draft } = fetch

    try {
      await vendorRepository.updateProfile(draft.id, {
        registrationDraft: snapshot as Prisma.InputJsonValue,
      })

      await logAudit({
        userId: invitation.createdBy,
        action: AuditAction.SelfRegister,
        entityType: AuditEntity.Vendor,
        entityId: draft.id,
        status: AuditStatus.Success,
        metadata: { savedDraft: true, businessName: draft.businessName },
      })

      return { vendorId: draft.id }
    } catch (err) {
      console.error('Save registration draft failed:', err)
      throw err
    }
  },

  async getVendorForActivationForm(vendorId: string) {
    const vendor = await vendorRepository.findForUpdateForm(vendorId)
    if (!vendor) throw new NotFoundError('Vendor not found')
    if (vendor.status !== VENDOR_STATUS.INACTIVE) {
      throw new ConflictError('Vendor is not in Inactive status')
    }
    return vendor
  },

  async submitVendorActivation(
    vendorId: string,
    dto: VendorActivateDTO,
    incomingBankAccountsRaw: IncomingBankAccount[],
    actor: ActorContext,
  ): Promise<VendorActivateResult> {
    const snapshot = await vendorRepository.findForUpdateForm(vendorId)
    if (!snapshot) throw new NotFoundError('Vendor not found')
    if (snapshot.status !== VENDOR_STATUS.INACTIVE) {
      throw new ConflictError('Vendor is not in Inactive status')
    }

    const riskAnswers = dto.riskAssessmentAnswers as RiskAnswers | undefined
    const { riskTotalScore, riskCategory, riskConfigVersion } =
      resolveRiskAssessment(riskAnswers)

    try {
      await prisma.$transaction(async (tx) => {
        await vendorRepository.updateCore(
          vendorId,
          {
            businessName: dto.businessName,
            natureOfBusiness: dto.natureOfBusiness,
            gstNumber: dto.gstNumber || null,
            gstLegalName: dto.gstLegalName || null,
            gstTradeName: dto.gstTradeName || null,
            gstStatus: dto.gstStatus || null,
            gstRegistrationDate: dto.gstRegistrationDate
              ? new Date(dto.gstRegistrationDate)
              : null,
            gstBusinessType: dto.gstBusinessType || null,
            gstAddress: dto.gstAddress || null,
            gstCity: dto.gstCity || null,
            gstState: dto.gstState || null,
            gstPincode: dto.gstPincode || null,
            gstVerified: dto.gstVerified ?? snapshot.gstVerified,
            isGstCorporateTaxpayer: dto.isGstCorporateTaxpayer,
            website: dto.website || null,
            isRegisteredMsme: dto.isRegisteredMsme,
            msmeNumber: dto.msmeRegistrationNumber || dto.msmeNumber || null,
            msmeType: dto.msmeType || null,
            status: VENDOR_STATUS.SUBMITTED,
          },
          tx,
        )

        await vendorRepository.updateProfile(
          vendorId,
          {
            paymentFrequency: dto.paymentFrequency,
            paygroup: dto.paygroup,
            natureOfExperience: dto.natureOfExperience,
            eInvoice: dto.eInvoice,
            businessAddress: dto.businessAddress || null,
            businessCity: dto.businessCity || null,
            businessState: dto.businessState || null,
            businessPostalCode: dto.businessPostalCode || null,
            companyEmail: dto.companyEmail,
            companyPhone: dto.companyPhone,
            customerContact: dto.customerContact,
            isExistingKotakVendor: dto.isExistingKotakVendor,
            kotakGroupCompanyId: dto.kotakGroupCompanyId || null,
            isRelatedToBroker: dto.isRelatedToBroker,
            brokerId: dto.brokerId || null,
            brokerName: dto.brokerName || null,
            isRelatedToEmployee: dto.isRelatedToEmployee,
            relatedEmployeeId: dto.relatedEmployeeId || null,
            relatedEmployeeName: dto.relatedEmployeeName || null,
            backgroundChecksPerformed: dto.backgroundChecksPerformed,
            backgroundChecksRemarks: dto.backgroundChecksRemarks,
            isVendorReferred: dto.isVendorReferred,
            referredByEmployeeId: dto.referredByEmployeeId || null,
            referredByEmployeeName: dto.referredByEmployeeName || null,
            reasonForVendorSelection: dto.reasonForVendorSelection,

            riskAssessmentAnswers: (riskAnswers ?? Prisma.JsonNull) as
              | Prisma.InputJsonValue
              | typeof Prisma.JsonNull,
            riskTotalScore,
            riskCategory,
            riskConfigVersion,
          },
          tx,
        )

        await vendorRepository.replaceContacts(vendorId, dto.contacts, tx)

        const paired = dto.bankAccounts.map((acc, i) => ({
          id: incomingBankAccountsRaw[i]?.id,
          data: acc,
        }))
        await vendorRepository.syncBankAccounts(vendorId, paired, tx)

        await vendorRepository.replaceDocuments(
          vendorId,
          dto.documents ?? [],
          actor.userId,
          tx,
        )
      })

      await initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendorId,
        createdBy: actor.userId,
      })

      await logAudit({
        userId: actor.userId,
        action: AuditAction.Activate,
        entityType: AuditEntity.Vendor,
        entityId: vendorId,
        status: AuditStatus.Success,
        metadata: {
          activatedFromInactive: true,
          submittedForApproval: true,
          businessName: dto.businessName,
          documentCount: dto.documents?.length ?? 0,
          bankAccountsCount: dto.bankAccounts.length,
          riskCategory,
          riskTotalScore,
          riskConfigVersion,
        },
      })

      return { vendorId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to activate vendor'
      console.error('Vendor activation submit failed:', err)
      await logAudit({
        userId: actor.userId,
        action: AuditAction.Activate,
        entityType: AuditEntity.Vendor,
        entityId: vendorId,
        status: AuditStatus.Failure,
        metadata: { activatedFromInactive: true, error: message },
      })
      throw err
    }
  },

  async getVendorForUpdateForm(vendorId: string) {
    const vendor = await vendorRepository.findForUpdateForm(vendorId)
    if (!vendor) throw new NotFoundError('Vendor not found')
    if (vendor.status !== VENDOR_STATUS.ACTIVE) {
      throw new ConflictError('Only Active vendors can be updated')
    }
    return vendor
  },

  async submitVendorUpdate(
    vendorId: string,
    dto: VendorUpdateDTO,
    incomingBankAccountsRaw: IncomingBankAccount[],
    actor: ActorContext,
  ): Promise<VendorUpdateResult> {
    const snapshot = await vendorRepository.findForUpdateForm(vendorId)
    if (!snapshot) throw new NotFoundError('Vendor not found')
    if (snapshot.status !== VENDOR_STATUS.ACTIVE) {
      throw new ConflictError('Only Active vendors can be updated')
    }

    const riskAnswers = dto.riskAssessmentAnswers as RiskAnswers | undefined
    const { riskTotalScore, riskCategory, riskConfigVersion } =
      resolveRiskAssessment(riskAnswers)

    const diff = computeVendorDiff(snapshot, dto)
    if (!diff.meta.hasAnyChange) {
      throw new ValidationError('No changes detected')
    }

    try {
      await prisma.$transaction(async (tx) => {
        await vendorRepository.updateCore(
          vendorId,
          {
            businessName: dto.businessName,
            natureOfBusiness: dto.natureOfBusiness,
            gstNumber: dto.gstNumber || null,
            gstLegalName: dto.gstLegalName || null,
            gstTradeName: dto.gstTradeName || null,
            gstStatus: dto.gstStatus || null,
            gstRegistrationDate: dto.gstRegistrationDate
              ? new Date(dto.gstRegistrationDate)
              : null,
            gstBusinessType: dto.gstBusinessType || null,
            gstAddress: dto.gstAddress || null,
            gstCity: dto.gstCity || null,
            gstState: dto.gstState || null,
            gstPincode: dto.gstPincode || null,
            gstVerified: dto.gstVerified ?? snapshot.gstVerified,
            isGstCorporateTaxpayer: dto.isGstCorporateTaxpayer,
            website: dto.website || null,
            isRegisteredMsme: dto.isRegisteredMsme,
            msmeNumber: dto.msmeRegistrationNumber || dto.msmeNumber || null,
            msmeType: dto.msmeType || null,
            status: VENDOR_STATUS.SUBMITTED,
          },
          tx,
        )

        await vendorRepository.updateProfile(
          vendorId,
          {
            paymentFrequency: dto.paymentFrequency,
            paygroup: dto.paygroup,
            natureOfExperience: dto.natureOfExperience,
            eInvoice: dto.eInvoice,
            businessAddress: dto.businessAddress || null,
            businessCity: dto.businessCity || null,
            businessState: dto.businessState || null,
            businessPostalCode: dto.businessPostalCode || null,
            companyEmail: dto.companyEmail,
            companyPhone: dto.companyPhone,
            customerContact: dto.customerContact,
            isExistingKotakVendor: dto.isExistingKotakVendor,
            kotakGroupCompanyId: dto.kotakGroupCompanyId || null,
            isRelatedToBroker: dto.isRelatedToBroker,
            brokerId: dto.brokerId || null,
            brokerName: dto.brokerName || null,
            isRelatedToEmployee: dto.isRelatedToEmployee,
            relatedEmployeeId: dto.relatedEmployeeId || null,
            relatedEmployeeName: dto.relatedEmployeeName || null,
            backgroundChecksPerformed: dto.backgroundChecksPerformed,
            backgroundChecksRemarks: dto.backgroundChecksRemarks,
            isVendorReferred: dto.isVendorReferred,
            referredByEmployeeId: dto.referredByEmployeeId || null,
            referredByEmployeeName: dto.referredByEmployeeName || null,
            reasonForVendorSelection: dto.reasonForVendorSelection,

            riskAssessmentAnswers: (riskAnswers ?? Prisma.JsonNull) as
              | Prisma.InputJsonValue
              | typeof Prisma.JsonNull,
            riskTotalScore,
            riskCategory,
            riskConfigVersion,
          },
          tx,
        )

        await vendorRepository.replaceContacts(vendorId, dto.contacts, tx)

        const paired = dto.bankAccounts.map((acc, i) => ({
          id: incomingBankAccountsRaw[i]?.id,
          data: acc,
        }))
        await vendorRepository.syncBankAccounts(vendorId, paired, tx)

        await vendorRepository.replaceDocuments(
          vendorId,
          dto.documents ?? [],
          actor.userId,
          tx,
        )
      })

      await initiateWorkflow({
        entityType: 'VENDOR_REGISTRATION',
        entityId: vendorId,
        createdBy: actor.userId,
      })

      await logAudit({
        userId: actor.userId,
        action: AuditAction.Update,
        entityType: AuditEntity.Vendor,
        entityId: vendorId,
        status: AuditStatus.Success,
        oldValues: toJsonSafe(snapshot),
        newValues: toJsonSafe(diff),
        metadata: {
          updateRequestedFromActive: true,
          submittedForApproval: true,
          changedFieldCount: diff.meta.changedFieldCount,
          businessName: dto.businessName,
          documentCount: dto.documents?.length ?? 0,
          bankAccountsCount: dto.bankAccounts.length,
          riskCategory,
          riskTotalScore,
          riskConfigVersion,
        },
      })

      return { vendorId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update vendor'
      console.error('Vendor update submit failed:', err)
      await logAudit({
        userId: actor.userId,
        action: AuditAction.Update,
        entityType: AuditEntity.Vendor,
        entityId: vendorId,
        status: AuditStatus.Failure,
        metadata: { updateRequestedFromActive: true, error: message },
      })
      throw err
    }
  },

  /**
   * Bulk-deactivates vendors from already-parsed file rows (Oracle export).
   * Matching is strict on (panNumber, oracleVendorCode): rows with no match are
   * reported as errors, and rows whose vendor is already Inactive are skipped.
   * Rows are expected to be field-validated by the caller (non-empty pan/code).
   */
  async deactivateFromRows(
    rows: BulkDeactivateRow[],
    actor: ActorContext,
  ): Promise<BulkDeactivateSummary> {
    const deactivated: BulkDeactivatedVendor[] = []
    const skipped: BulkSkippedVendor[] = []
    const errors: BulkDeactivateError[] = []

    if (rows.length === 0) {
      return { totalRows: 0, deactivated, skipped, errors }
    }

    // Batch-load every candidate in a single query, keyed by PAN + code.
    const candidates = await vendorRepository.findManyByPanAndCodes(
      rows.map((r) => ({ panNumber: r.panNumber, oracleVendorCode: r.vendorCode })),
    )
    const byKey = new Map(
      candidates
        .filter((c): c is typeof c & { oracleVendorCode: string } =>
          Boolean(c.oracleVendorCode),
        )
        .map((c) => [bulkMatchKey(c.panNumber, c.oracleVendorCode), c]),
    )

    // Resolve every row first, then apply updates in one transaction.
    const toDeactivate: Array<{
      row: BulkDeactivateRow
      vendor: (typeof candidates)[number]
    }> = []

    for (const row of rows) {
      const vendor = byKey.get(bulkMatchKey(row.panNumber, row.vendorCode))
      if (!vendor) {
        errors.push({
          rowNumber: row.rowNumber,
          panNumber: row.panNumber,
          vendorCode: row.vendorCode,
          reason: 'No vendor found with this PAN + Vendor Code',
        })
        continue
      }
      if (vendor.status === VENDOR_STATUS.INACTIVE) {
        skipped.push({
          rowNumber: row.rowNumber,
          panNumber: row.panNumber,
          vendorCode: row.vendorCode,
          businessName: vendor.businessName,
        })
        continue
      }
      toDeactivate.push({ row, vendor })
    }

    if (toDeactivate.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const { vendor } of toDeactivate) {
          await vendorRepository.updateCore(
            vendor.id,
            { status: VENDOR_STATUS.INACTIVE },
            tx,
          )
        }
      })

      for (const { row, vendor } of toDeactivate) {
        deactivated.push({
          vendorId: vendor.id,
          panNumber: row.panNumber,
          vendorCode: row.vendorCode,
          businessName: vendor.businessName,
        })
        await logAudit({
          userId: actor.userId,
          action: AuditAction.Deactivate,
          entityType: AuditEntity.Vendor,
          entityId: vendor.id,
          status: AuditStatus.Success,
          oldValues: { status: vendor.status },
          newValues: { status: VENDOR_STATUS.INACTIVE },
          metadata: { source: 'bulk-deactivation', vendorCode: row.vendorCode },
        })
      }
    }

    // One summary entry for the whole bulk operation.
    await logAudit({
      userId: actor.userId,
      action: AuditAction.BulkDeactivate,
      entityType: AuditEntity.Vendor,
      status: AuditStatus.Success,
      metadata: {
        totalRows: rows.length,
        deactivatedCount: deactivated.length,
        skippedCount: skipped.length,
        errorCount: errors.length,
      },
    })

    return { totalRows: rows.length, deactivated, skipped, errors }
  },
}

/** Composite lookup key: PAN + Oracle vendor code identify exactly one vendor. */
function bulkMatchKey(panNumber: string, vendorCode: string): string {
  return `${panNumber}|${vendorCode}`
}

function toJsonSafe<T>(value: T): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>
}
