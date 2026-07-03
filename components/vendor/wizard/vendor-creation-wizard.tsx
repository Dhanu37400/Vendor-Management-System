'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { WizardProgress } from './wizard-progress'
import { Step1TaxInformation } from './step1-tax-information'
import { Step4BankDetails } from './step4-bank-details'
import { Step4PaygroupDetails } from './step4-paygroup-details'
import { Step5OtherDetails } from './step5-other-details'
import { Step6DocumentUpload } from './step6-document-upload'
import { Step7RiskCategorization } from './step7-risk-categorization'
import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { isVendorDocumentMandatory } from '@/lib/constants/vendor-document-types'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'

interface DocumentTypeOption {
  id: string
  name: string
  isMandatory: boolean
}

/** Uniform result shape every wizard submit action returns. */
export type VendorWizardSubmitResult =
  | { success: true; vendorId: string }
  | { success: false; error: string; fieldErrors?: Record<string, string[] | undefined> }

interface VendorCreationWizardProps {
  documentTypes: DocumentTypeOption[]
  initialData?: Partial<VendorCreationWizardData>
  vendorId?: string
  readOnlySteps?: number[]
  gstNumberReadOnly?: boolean
  hideGstVerifyButton?: boolean
  /**
   * Bypass the "GST already registered" duplicate check during re-verification.
   * Used by the activate flow, where the GST necessarily already exists in the system.
   */
  skipGstDuplicateCheck?: boolean
  /**
   * Server action invoked with the assembled FormData on final submit.
   * Actions that need a vendorId should be pre-bound by the caller
   * (e.g. `submitForUpdate.bind(null, vendorId)`).
   */
  onSubmit: (formData: FormData) => Promise<VendorWizardSubmitResult>
  /** `?success=` value appended to the `/vendors/{id}` redirect on success. */
  successParam?: string
}

const WIZARD_STEPS = [
  { number: 1, title: 'Tax Information', description: 'GST & PAN Details' },
  { number: 2, title: 'Bank Details', description: 'Account Information' },
  { number: 3, title: 'Paygroup Details', description: 'Payment Method & TDS' },
  { number: 4, title: 'Document Upload', description: 'Optional Documents' },
  { number: 5, title: 'Other Details', description: 'Classification & Relationships' },
  { number: 6, title: 'Risk Categorization', description: 'Risk Assessment' },
]

export function VendorCreationWizard({
  documentTypes,
  initialData,
  vendorId,
  readOnlySteps,
  gstNumberReadOnly,
  hideGstVerifyButton,
  skipGstDuplicateCheck,
  onSubmit,
  successParam = 'submitted_for_approval',
}: VendorCreationWizardProps) {
  const isUpdateMode = Boolean(vendorId)
  const lockedSteps = readOnlySteps ?? []
  const isStepLocked = (step: number) => lockedSteps.includes(step)
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(1)
  const [formData, setFormData] = useState<Partial<VendorCreationWizardData>>(() => initialData ?? {})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [stepErrors, setStepErrors] = useState<Record<number, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const submitErrorRef = useRef<HTMLDivElement>(null)

  const showSubmitError = (message: string) => {
    setSubmitError(message)
    requestAnimationFrame(() => {
      submitErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const updateFormData = (stepData: Partial<VendorCreationWizardData>) => {
    setFormData(prev => ({ ...prev, ...stepData }))
  }

  const handleNext = () => {
    const isValid = validateStep(currentStep)
    if (isValid) {
      setCurrentStep(prev => Math.min(prev + 1, 6))
      setStepErrors(prev => ({ ...prev, [currentStep]: '' }))
    }
  }

  const handleBack = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1))
  }

  const validateStep = (step: number): boolean => {
    if (isStepLocked(step)) return true
    switch (step) {
      case 1:
        if (!formData.panNumber) {
          setStepErrors(prev => ({ ...prev, 1: 'PAN number is required' }))
          return false
        }
        if (!formData.companyEmail) {
          setStepErrors(prev => ({ ...prev, 1: 'Company email is required' }))
          return false
        }
        if (!formData.companyPhone) {
          setStepErrors(prev => ({ ...prev, 1: 'Company phone is required' }))
          return false
        }
        if (!formData.customerContact) {
          setStepErrors(prev => ({ ...prev, 1: 'Customer contact is required' }))
          return false
        }
        if (!formData.isGstCorporateTaxpayer) {
          if (!formData.gstLegalName || !formData.gstBusinessType ||
              !formData.businessAddress || !formData.businessCity ||
              !formData.businessState || !formData.businessPostalCode) {
            setStepErrors(prev => ({ ...prev, 1: 'Manual GST entry requires complete details' }))
            return false
          }
        }
        if (formData.isRegisteredMsme && formData.msmeRegistrationNumber && !formData.msmeType) {
          setStepErrors(prev => ({ ...prev, 1: 'MSME Type is required when MSME Registration Number is provided' }))
          return false
        }
        return true
      case 2:
        if (!formData.bankAccounts || formData.bankAccounts.length === 0) {
          setStepErrors(prev => ({ ...prev, 2: 'At least one bank account is required' }))
          return false
        }
        for (const account of formData.bankAccounts) {
          if (!account.bankMasterId || !account.accountHolderName || !account.accountNumber || 
              !account.ifscCode || !account.address || !account.stateId || !account.city || !account.pinCode) {
            setStepErrors(prev => ({ ...prev, 2: 'All bank account fields marked with * are required' }))
            return false
          }
          if (account.address.trim().length < 5) {
            setStepErrors((prev) => ({
              ...prev,
              2: 'Bank branch address must be at least 5 characters',
            }))
            return false
          }
          if (account.bankName.toLowerCase().includes('kotak') && !account.crn) {
            setStepErrors(prev => ({ ...prev, 2: 'CRN is required for Kotak Bank accounts' }))
            return false
          }
          if (account.verificationStatus !== 'VERIFIED') {
            setStepErrors(prev => ({ ...prev, 2: 'Each bank account must be verified before continuing' }))
            return false
          }
        }
        return true
      case 3:
        if (!formData.paygroup || !formData.natureOfBusiness || !formData.natureOfExperience ||
            formData.eInvoice === undefined) {
          setStepErrors(prev => ({ ...prev, 3: 'All paygroup details fields are required' }))
          return false
        }
        return true
      case 4: {
        const uploaded = new Set((formData.documents ?? []).map(d => d.documentTypeId))
        const missing = documentTypes.filter(dt =>
          isVendorDocumentMandatory(dt, { msmeVerified: formData.msmeVerified }) &&
          !uploaded.has(dt.id)
        )
        if (missing.length > 0) {
          setStepErrors(prev => ({
            ...prev,
            4: `Upload required document${missing.length > 1 ? 's' : ''}: ${missing.map(d => d.name).join(', ')}`,
          }))
          return false
        }
        return true
      }
      case 5:
        if (!formData.paymentFrequency) {
          setStepErrors(prev => ({ ...prev, 5: 'Payment frequency is required' }))
          return false
        }
        if (formData.isExistingKotakVendor === undefined) {
          setStepErrors(prev => ({ ...prev, 5: 'Select Yes or No for existing Kotak vendor' }))
          return false
        }
        if (formData.isExistingKotakVendor && !formData.kotakGroupCompanyId) {
          setStepErrors(prev => ({ ...prev, 5: 'Select the Kotak group company' }))
          return false
        }
        if (formData.isRelatedToBroker === undefined) {
          setStepErrors(prev => ({ ...prev, 5: 'Select Yes or No for broker relation' }))
          return false
        }
        if (formData.isRelatedToBroker && (!formData.brokerId || !formData.brokerName)) {
          setStepErrors(prev => ({ ...prev, 5: 'Select the related broker' }))
          return false
        }
        if (formData.isRelatedToEmployee === undefined) {
          setStepErrors(prev => ({ ...prev, 5: 'Select Yes or No for employee relation' }))
          return false
        }
        if (formData.isRelatedToEmployee && (!formData.relatedEmployeeId || !formData.relatedEmployeeName)) {
          setStepErrors(prev => ({ ...prev, 5: 'Select the related employee' }))
          return false
        }
        if (formData.backgroundChecksPerformed === undefined) {
          setStepErrors(prev => ({ ...prev, 5: 'Select Yes or No for background checks' }))
          return false
        }
        if (!formData.backgroundChecksRemarks || formData.backgroundChecksRemarks.trim() === '') {
          setStepErrors(prev => ({ ...prev, 5: 'Background-check remarks are required' }))
          return false
        }
        if (formData.isVendorReferred === undefined) {
          setStepErrors(prev => ({ ...prev, 5: 'Select Yes or No for vendor referral' }))
          return false
        }
        if (formData.isVendorReferred && (!formData.referredByEmployeeId || !formData.referredByEmployeeName)) {
          setStepErrors(prev => ({ ...prev, 5: 'Select the referring employee' }))
          return false
        }
        if (!formData.reasonForVendorSelection || formData.reasonForVendorSelection.trim() === '') {
          setStepErrors(prev => ({ ...prev, 5: 'Reason for vendor selection is required' }))
          return false
        }
        return true
      case 6: {
        const answers = (formData.riskAssessmentAnswers ?? {}) as Record<string, number>
        const requiredIds = [
          'criticality-of-service',
          'difficulty-to-replace-vendor',
          'data-access',
          'mode-of-access',
          'cloud-based-service',
          'expected-contract-value',
          'compliance-with-laws',
        ]
        const missing = requiredIds.filter(id => ![1, 2, 3].includes(answers[id]))
        if (missing.length > 0) {
          setStepErrors(prev => ({ ...prev, 6: 'Please answer every risk question to continue.' }))
          return false
        }
        return true
      }
      default:
        return true
    }
  }

  const handleSubmit = async () => {
    const allValid = [1, 2, 3, 4, 5, 6].every(step => validateStep(step))
    if (!allValid) {
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const submitData = new FormData()
      
      submitData.append('isGstCorporateTaxpayer', String(formData.isGstCorporateTaxpayer ?? true))
      submitData.append('gstNumber', formData.gstNumber || '')
      submitData.append('gstVerified', String(formData.gstVerified || false))
      submitData.append('gstLegalName', formData.gstLegalName || '')
      submitData.append('gstTradeName', formData.gstTradeName || '')
      submitData.append('gstStatus', formData.gstStatus || '')
      submitData.append('gstRegistrationDate', formData.gstRegistrationDate || '')
      submitData.append('gstBusinessType', formData.gstBusinessType || '')
      submitData.append('gstAddress', formData.gstAddress || '')
      submitData.append('gstCity', formData.gstCity || '')
      submitData.append('gstState', formData.gstState || '')
      submitData.append('gstPincode', formData.gstPincode || '')
      submitData.append('businessAddress',    formData.businessAddress    || '')
      submitData.append('businessCity',       formData.businessCity       || '')
      submitData.append('businessState',      formData.businessState      || '')
      submitData.append('businessPostalCode', formData.businessPostalCode || '')
      submitData.append('companyEmail',       formData.companyEmail       || '')
      submitData.append('companyPhone',       formData.companyPhone       || '')
      submitData.append('customerContact',    formData.customerContact    || '')
      submitData.append('website', formData.website || '')
      submitData.append('isRegisteredMsme', String(formData.isRegisteredMsme || false))
      submitData.append('msmeRegistrationNumber', formData.msmeRegistrationNumber || '')
      submitData.append('msmeType', formData.msmeType || '')
      submitData.append('panNumber', formData.panNumber || '')
      submitData.append('paymentFrequency', formData.paymentFrequency || '')
      submitData.append('paygroup', formData.paygroup || '')
      submitData.append('natureOfBusiness', formData.natureOfBusiness || '')
      submitData.append('natureOfExperience', formData.natureOfExperience || '')
      submitData.append('eInvoice', String(formData.eInvoice ?? false))
            
      submitData.append('isExistingKotakVendor',     String(formData.isExistingKotakVendor ?? false))
      submitData.append('kotakGroupCompanyId',       formData.kotakGroupCompanyId ?? '')
      submitData.append('isRelatedToBroker',         String(formData.isRelatedToBroker ?? false))
      submitData.append('brokerId',                  formData.brokerId ?? '')
      submitData.append('brokerName',                formData.brokerName ?? '')
      submitData.append('isRelatedToEmployee',       String(formData.isRelatedToEmployee ?? false))
      submitData.append('relatedEmployeeId',         formData.relatedEmployeeId ?? '')
      submitData.append('relatedEmployeeName',       formData.relatedEmployeeName ?? '')
      submitData.append('backgroundChecksPerformed', String(formData.backgroundChecksPerformed ?? false))
      submitData.append('backgroundChecksRemarks',   formData.backgroundChecksRemarks ?? '')
      submitData.append('isVendorReferred',          String(formData.isVendorReferred ?? false))
      submitData.append('referredByEmployeeId',      formData.referredByEmployeeId ?? '')
      submitData.append('referredByEmployeeName',    formData.referredByEmployeeName ?? '')
      submitData.append('reasonForVendorSelection',  formData.reasonForVendorSelection ?? '')
      
      submitData.append('contacts', JSON.stringify([]))
      submitData.append('bankAccounts', JSON.stringify(formData.bankAccounts || []))
      submitData.append('documents', JSON.stringify(formData.documents || []))
      submitData.append('riskAssessmentAnswers', JSON.stringify(formData.riskAssessmentAnswers ?? {}))

      const result = await onSubmit(submitData)
      if (!result.success) {
        const fieldDetails = result.fieldErrors
          ? Object.entries(result.fieldErrors)
              .flatMap(([field, msgs]) => (msgs ?? []).map(m => `${field}: ${m}`))
              .join(' · ')
          : ''
        showSubmitError(fieldDetails ? `${result.error} ${fieldDetails}` : result.error)
        return
      }
      router.push(`/vendors/${result.vendorId}?success=${successParam}`)
    } catch (error) {
      console.error('Submission error:', error)
      showSubmitError('Something went wrong submitting the vendor. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <Step1TaxInformation
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[1]}
            hideInvite={isUpdateMode}
            readOnly={isStepLocked(1)}
            gstNumberReadOnly={gstNumberReadOnly}
            vendorIdForVerification={gstNumberReadOnly ? vendorId : undefined}
            skipGstDuplicateCheck={skipGstDuplicateCheck}
            hideGstVerifyButton={hideGstVerifyButton}
          />
        )
      case 2:
        return (
          <Step4BankDetails
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[2]}
            readOnly={isStepLocked(2)}
          />
        )
      case 3:
        return (
          <Step4PaygroupDetails
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[3]}
            readOnly={isStepLocked(3)}
          />
        )
      case 4:
        return (
          <Step6DocumentUpload
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[4]}
            documentTypes={documentTypes}
            readOnly={isStepLocked(4)}
          />
        )
      case 5:
        return (
          <Step5OtherDetails
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[5]}
          />
        )
      case 6:
        return (
          <Step7RiskCategorization
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[6]}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      {submitError && (
        <div
          ref={submitErrorRef}
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-destructive"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">Couldn&apos;t submit vendor</p>
            <p className="text-sm mt-1">{submitError}</p>
          </div>
        </div>
      )}

      <WizardProgress
        currentStep={currentStep}
        totalSteps={6}
        steps={WIZARD_STEPS}
      />

      <Card>
        <CardContent className="pt-6">
          {renderStep()}

          <div className="flex justify-between mt-8 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={currentStep === 1 || isSubmitting}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Back
            </Button>

            {currentStep < 6 ? (
              <Button
                type="button"
                onClick={handleNext}
                disabled={isSubmitting}
              >
                Next
                <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isUpdateMode ? 'Submitting…' : 'Creating Vendor...'}
                  </>
                ) : (
                  isUpdateMode ? 'Submit for Approval' : 'Create Vendor & Submit for Approval'
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
