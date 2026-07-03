'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { WizardProgress } from './wizard-progress'
import { Step1TaxInformation } from './step1-tax-information'
import { Step4BankDetails } from '@/components/vendor/wizard/step4-bank-details'
import { Step4PaygroupDetails } from '@/components/vendor/wizard/step4-paygroup-details'
import { Step6DocumentUpload } from '@/components/vendor/wizard/step6-document-upload'
import { saveVendorRegistrationDraft, submitVendorRegistration } from '../actions'
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Save } from 'lucide-react'
import { isVendorDocumentMandatory } from '@/lib/constants/vendor-document-types'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import type { LockedVendorData } from './locked-vendor-data'

interface DocumentTypeOption {
  id: string
  name: string
  isMandatory: boolean
}

interface VendorRegistrationWizardProps {
  token: string
  lockedData: LockedVendorData
  documentTypes: DocumentTypeOption[]
  savedDraft?: Partial<VendorCreationWizardData> | null
}

const WIZARD_STEPS = [
  { number: 1, title: 'Tax Information', description: 'Pre-verified details' },
  { number: 2, title: 'Bank Details', description: 'Account information' },
  { number: 3, title: 'Paygroup Details', description: 'Payment details' },
  { number: 4, title: 'Documents', description: 'Optional uploads' },
]

const TOTAL_STEPS = WIZARD_STEPS.length

export function VendorRegistrationWizard({
  token,
  lockedData,
  documentTypes,
  savedDraft,
}: VendorRegistrationWizardProps) {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(1)
  // Seed MSME from the admin-supplied draft so that (a) if the inviter already
  // verified Udyam, the vendor sees it pre-filled instead of a blank "No", and
  // (b) the submit payload doesn't wipe admin-supplied MSME when the vendor
  // leaves Step 3 untouched. The vendor can still flip/verify their own number.
  const msmeVerified = lockedData.isRegisteredMsme && !!lockedData.msmeNumber
  // A previously saved draft (banks/paygroup/documents/MSME) overrides the MSME seed so
  // the vendor resumes exactly where they left off when returning via the same link.
  const [formData, setFormData] = useState<Partial<VendorCreationWizardData>>({
    isRegisteredMsme: lockedData.isRegisteredMsme,
    msmeRegistrationNumber: lockedData.msmeNumber ?? '',
    msmeType: lockedData.msmeType ?? undefined,
    msmeVerified,
    ...(savedDraft ?? {}),
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [stepErrors, setStepErrors] = useState<Record<number, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const submitErrorRef = useRef<HTMLDivElement>(null)
  const saveSuccessRef = useRef<HTMLDivElement>(null)

  const showSubmitError = (message: string) => {
    setSubmitError(message)
    requestAnimationFrame(() => {
      submitErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const updateFormData = (stepData: Partial<VendorCreationWizardData>) => {
    setSaveSuccess(null)
    setFormData((prev) => ({ ...prev, ...stepData }))
  }

  // Shared payload builder for both save-draft and final submit so the persisted keys
  // always match what the server-side parser expects.
  const buildFormData = (): FormData => {
    const fd = new FormData()
    fd.append('bankAccounts', JSON.stringify(formData.bankAccounts || []))
    fd.append('paygroup', formData.paygroup || '')
    fd.append('natureOfBusiness', formData.natureOfBusiness || '')
    fd.append('natureOfExperience', formData.natureOfExperience || '')
    fd.append('eInvoice', String(formData.eInvoice ?? false))
    fd.append('isRegisteredMsme', String(formData.isRegisteredMsme ?? false))
    fd.append('msmeRegistrationNumber', formData.msmeRegistrationNumber || '')
    fd.append('msmeType', formData.msmeType || '')
    fd.append('msmeVerified', String(formData.msmeVerified ?? false))
    fd.append('documents', JSON.stringify(formData.documents || []))
    return fd
  }

  const handleSaveDraft = async () => {
    setIsSaving(true)
    setSubmitError(null)
    setSaveSuccess(null)
    try {
      const result = await saveVendorRegistrationDraft(token, buildFormData())
      if (!result.success) {
        showSubmitError(result.error)
        return
      }
      setSaveSuccess(
        'Draft saved — you can safely close this tab and return later using the same link.',
      )
      requestAnimationFrame(() => {
        saveSuccessRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } catch (error) {
      console.error('Save draft error:', error)
      showSubmitError('Something went wrong saving your draft. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleNext = () => {
    const isValid = validateStep(currentStep)
    if (isValid) {
      setSaveSuccess(null)
      setCurrentStep((prev) => Math.min(prev + 1, TOTAL_STEPS))
      setStepErrors((prev) => ({ ...prev, [currentStep]: '' }))
    }
  }

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1))
  }

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return true
      case 2:
        if (!formData.bankAccounts || formData.bankAccounts.length === 0) {
          setStepErrors((prev) => ({ ...prev, 2: 'At least one bank account is required' }))
          return false
        }
        for (const account of formData.bankAccounts) {
          if (
            !account.bankMasterId ||
            !account.accountHolderName ||
            !account.accountNumber ||
            !account.ifscCode ||
            !account.address ||
            !account.stateId ||
            !account.city ||
            !account.pinCode
          ) {
            setStepErrors((prev) => ({
              ...prev,
              2: 'All bank account fields marked with * are required',
            }))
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
            setStepErrors((prev) => ({
              ...prev,
              2: 'CRN is required for Kotak Bank accounts',
            }))
            return false
          }
          if (account.verificationStatus !== 'VERIFIED') {
            setStepErrors((prev) => ({
              ...prev,
              2: 'Each bank account must be verified before continuing',
            }))
            return false
          }
        }
        return true
      case 3:
        if (
          !formData.paygroup ||
          !formData.natureOfBusiness ||
          !formData.natureOfExperience ||
          formData.eInvoice === undefined
        ) {
          setStepErrors((prev) => ({
            ...prev,
            3: 'All paygroup details fields are required',
          }))
          return false
        }
        return true
      case 4: {
        const uploaded = new Set((formData.documents ?? []).map((d) => d.documentTypeId))
        const missing = documentTypes.filter(
          (dt) =>
            isVendorDocumentMandatory(dt, { msmeVerified: formData.msmeVerified }) &&
            !uploaded.has(dt.id),
        )
        if (missing.length > 0) {
          setStepErrors((prev) => ({
            ...prev,
            4: `Upload required document${missing.length > 1 ? 's' : ''}: ${missing
              .map((d) => d.name)
              .join(', ')}`,
          }))
          return false
        }
        return true
      }
      default:
        return true
    }
  }

  const handleSubmit = async () => {
    const allValid = [1, 2, 3, 4].every((step) => validateStep(step))
    if (!allValid) return

    setIsSubmitting(true)
    setSubmitError(null)
    setSaveSuccess(null)
    try {
      const result = await submitVendorRegistration(token, buildFormData())
      if (!result.success) {
        const fieldDetails = result.fieldErrors
          ? Object.entries(result.fieldErrors)
              .flatMap(([field, msgs]) => (msgs ?? []).map((m) => `${field}: ${m}`))
              .join(' · ')
          : ''
        showSubmitError(fieldDetails ? `${result.error} ${fieldDetails}` : result.error)
        return
      }
      router.push('/vendor-registration/success')
    } catch (error) {
      console.error('Submission error:', error)
      showSubmitError('Something went wrong submitting your registration. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <Step1TaxInformation lockedData={lockedData} error={stepErrors[1]} />
      case 2:
        return (
          <Step4BankDetails
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[2]}
            verifyEndpoint={`/api/vendor-registration/${token}/bank-accounts/verify`}
            statusEndpoint={`/api/vendor-registration/${token}/bank-accounts/verification-status`}
          />
        )
      case 3:
        return (
          <Step4PaygroupDetails
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[3]}
            verifyEndpoint={`/api/vendor-registration/${token}/msme/verify`}
          />
        )
      case 4:
        return (
          <Step6DocumentUpload
            data={formData}
            onUpdate={updateFormData}
            error={stepErrors[4]}
            documentTypes={documentTypes}
            uploadEndpoint={`/api/vendor-registration/${token}/documents/upload`}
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
            <p className="font-medium">Couldn&apos;t submit registration</p>
            <p className="text-sm mt-1">{submitError}</p>
          </div>
        </div>
      )}

      {saveSuccess && (
        <div
          ref={saveSuccessRef}
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-md border border-green-600/40 bg-green-50 p-4 text-green-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">Draft saved</p>
            <p className="text-sm mt-1">{saveSuccess}</p>
          </div>
        </div>
      )}

      <WizardProgress
        currentStep={currentStep}
        totalSteps={TOTAL_STEPS}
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
              disabled={currentStep === 1 || isSubmitting || isSaving}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Back
            </Button>

            <div className="flex items-center gap-3">
              {currentStep > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveDraft}
                  disabled={isSubmitting || isSaving}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Save
                    </>
                  )}
                </Button>
              )}

              {currentStep < TOTAL_STEPS ? (
                <Button type="button" onClick={handleNext} disabled={isSubmitting || isSaving}>
                  Next
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" onClick={handleSubmit} disabled={isSubmitting || isSaving}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting Registration...
                    </>
                  ) : (
                    'Submit Registration'
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
