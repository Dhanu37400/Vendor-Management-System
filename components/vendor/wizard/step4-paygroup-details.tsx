'use client'

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { AlertCircle, CheckCircle2, Download, Loader2, Search } from 'lucide-react'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import type { MsmeVerificationDetails } from '@/lib/integrations/msme/msme-api'

interface Step4Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
  readOnly?: boolean
  // Overridable so the vendor self-registration flow can route through its own
  // token-authenticated endpoint instead of the admin/session one.
  verifyEndpoint?: string
}

const MSME_TYPES = ['MICRO', 'SMALL', 'MEDIUM']

export function Step4PaygroupDetails({
  data,
  onUpdate,
  error,
  readOnly,
  verifyEndpoint = '/api/msme/verify',
}: Step4Props) {
  const [msmeNumber, setMsmeNumber] = useState(data.msmeRegistrationNumber || '')
  const [msmeLoading, setMsmeLoading] = useState(false)
  const [msmeError, setMsmeError] = useState('')
  const [msmeVerified, setMsmeVerified] = useState(data.msmeVerified || false)
  const [msmeDetails, setMsmeDetails] = useState<MsmeVerificationDetails | null>(null)

  const handleMsmeVerify = async () => {
    setMsmeError('')
    setMsmeDetails(null)

    if (!/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(msmeNumber)) {
      setMsmeError('Invalid Udyam number format. Expected UDYAM-XX-NN-NNNNNNN.')
      return
    }

    setMsmeLoading(true)
    try {
      const response = await fetch(verifyEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idNumber: msmeNumber.toUpperCase() }),
      })
      const result = await response.json()

      if (!result.success) {
        setMsmeError(result.error?.message || 'Failed to verify MSME number')
        return
      }

      const details = result.data as MsmeVerificationDetails
      setMsmeDetails(details)
      setMsmeVerified(true)
      setMsmeNumber(details.idNumber)
      onUpdate({
        msmeRegistrationNumber: details.idNumber,
        msmeType: details.msmeType,
        msmeVerified: true,
      })
    } catch {
      setMsmeError('Failed to connect to MSME verification service')
    } finally {
      setMsmeLoading(false)
    }
  }

  const resetMsmeVerification = () => {
    setMsmeVerified(false)
    setMsmeDetails(null)
    setMsmeError('')
    setMsmeNumber('')
    onUpdate({ msmeRegistrationNumber: '', msmeType: undefined, msmeVerified: false })
  }

  const handleMsmeRegisteredChange = (value: string) => {
    const isMsme = value === 'yes'
    if (!isMsme) {
      setMsmeVerified(false)
      setMsmeDetails(null)
      setMsmeError('')
      setMsmeNumber('')
      onUpdate({
        isRegisteredMsme: false,
        msmeRegistrationNumber: '',
        msmeType: undefined,
        msmeVerified: false,
      })
    } else {
      onUpdate({ isRegisteredMsme: true })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Paygroup Details</h3>
        <p className="text-sm text-muted-foreground">
          Payment method and business classification information
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <fieldset disabled={readOnly} className="space-y-6 disabled:opacity-90">
      <div className="space-y-2">
        <Label htmlFor="paygroup">Paygroup *</Label>
        <Select
          value={data.paygroup || ''}
          onValueChange={(value) => onUpdate({ paygroup: value as 'NEFT' | 'Standing Instruction' | 'Cheque' })}
        >
          <SelectTrigger id="paygroup">
            <SelectValue placeholder="Select paygroup" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="NEFT">NEFT</SelectItem>
            <SelectItem value="Standing Instruction">Standing Instruction</SelectItem>
            <SelectItem value="Cheque">Cheque</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Select the payment instruction method for this vendor
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="natureOfBusiness">Nature of Business *</Label>
        <Input
          id="natureOfBusiness"
          value={data.natureOfBusiness || ''}
          onChange={(e) => onUpdate({ natureOfBusiness: e.target.value })}
          placeholder="e.g., IT Services, Consulting, Manufacturing"
        />
        <p className="text-xs text-muted-foreground">
          Describe the primary business activity of the vendor
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="natureOfExperience">Nature of Experience *</Label>
        <Input
          id="natureOfExperience"
          value={data.natureOfExperience || ''}
          onChange={(e) => onUpdate({ natureOfExperience: e.target.value })}
          placeholder="e.g., 5 years in banking software, 10 years in facility management"
        />
        <p className="text-xs text-muted-foreground">
          Describe the vendor's relevant experience and expertise
        </p>
      </div>

      <div className="space-y-3">
        <Label>E-Invoice *</Label>
        <RadioGroup
          value={data.eInvoice === true ? 'yes' : data.eInvoice === false ? 'no' : ''}
          onValueChange={(value) => onUpdate({ eInvoice: value === 'yes' })}
          className="flex gap-4"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="einvoice-yes" />
            <Label htmlFor="einvoice-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="einvoice-no" />
            <Label htmlFor="einvoice-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        <p className="text-xs text-muted-foreground">
          Does this vendor support e-invoicing with IRN generation?
        </p>
      </div>

      {/* MSME Registration Section */}
      <div className="space-y-3">
        <Label>Registered as MSME? *</Label>
        <RadioGroup
          value={data.isRegisteredMsme ? 'yes' : 'no'}
          onValueChange={handleMsmeRegisteredChange}
          className="flex gap-4"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="msme-yes" />
            <Label htmlFor="msme-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="msme-no" />
            <Label htmlFor="msme-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>

        {data.isRegisteredMsme && (
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="msmeRegistrationNumber">MSME Registration Number *</Label>
              <div className="flex gap-2">
                <Input
                  id="msmeRegistrationNumber"
                  value={msmeNumber}
                  onChange={(e) => setMsmeNumber(e.target.value.toUpperCase())}
                  placeholder="UDYAM-DL-03-0006399"
                  maxLength={19}
                  disabled={msmeLoading || msmeVerified}
                  className="flex-1"
                />
                <Button
                  type="button"
                  onClick={handleMsmeVerify}
                  disabled={msmeLoading || msmeVerified || !msmeNumber}
                >
                  {msmeLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : msmeVerified ? (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Verified
                    </>
                  ) : (
                    <>
                      <Search className="mr-2 h-4 w-4" />
                      Verify MSME
                    </>
                  )}
                </Button>
              </div>
              {msmeError && (
                <p className="text-sm text-destructive">{msmeError}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Verifying will auto-fill MSME Type and enterprise details from the Udyam registry
              </p>
            </div>

            {msmeVerified && msmeDetails && (
              <Card className="border-green-200 bg-green-50">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    <h4 className="font-semibold text-green-900">MSME Details Verified</h4>
                    <Badge className="ml-auto bg-green-100 text-green-800">
                      {msmeDetails.msmeType}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Enterprise Name:</span>
                      <p className="font-medium">{msmeDetails.enterpriseName || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Organisation Type:</span>
                      <p className="font-medium">{msmeDetails.organisationType || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Major Activity:</span>
                      <p className="font-medium">{msmeDetails.majorActivity || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Classification:</span>
                      <p className="font-medium">
                        {msmeDetails.classificationYear} ({msmeDetails.msmeType})
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Registration Date:</span>
                      <p className="font-medium">
                        {msmeDetails.registrationDate
                          ? new Date(msmeDetails.registrationDate).toLocaleDateString()
                          : 'N/A'}
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      <span className="text-muted-foreground">Address:</span>
                      <p className="font-medium">
                        {[
                          msmeDetails.address.flat,
                          msmeDetails.address.building,
                          msmeDetails.address.road,
                          msmeDetails.address.city,
                          msmeDetails.address.state,
                          msmeDetails.address.pincode,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'N/A'}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-4"
                    onClick={resetMsmeVerification}
                  >
                    Change MSME Number
                  </Button>
                </CardContent>
              </Card>
            )}

            {msmeVerified && !msmeDetails && (
              <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-md text-sm">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="font-medium text-green-900">
                  MSME number {msmeNumber} verified
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-7"
                  onClick={resetMsmeVerification}
                >
                  Change MSME Number
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="msmeType">MSME Type *</Label>
              <Select
                value={data.msmeType || ''}
                disabled={msmeVerified}
                onValueChange={(value) => onUpdate({ msmeType: value as 'MICRO' | 'SMALL' | 'MEDIUM' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select MSME type" />
                </SelectTrigger>
                <SelectContent>
                  {MSME_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type.charAt(0) + type.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {msmeVerified && (
                <p className="text-xs text-muted-foreground">Auto-filled from Udyam record</p>
              )}
            </div>
          </div>
        )}

        {!data.isRegisteredMsme && (
          <div className="flex items-start gap-3 mt-4 p-3 bg-muted/50 border rounded-md text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            <div className="space-y-2">
              <p className="text-muted-foreground">
                Since this vendor is not registered as MSME, an MSME Non-Declaration is required.
                Download the template, fill it in, and upload it as the MSME No-Declaration document in the next step.
              </p>
              <Button asChild type="button" variant="outline" size="sm">
                <a href="/Format%20of%20MSME%20Declaration.docx" download>
                  <Download className="mr-2 h-4 w-4" />
                  Download MSME Declaration Template
                </a>
              </Button>
            </div>
          </div>
        )}
      </div>
      </fieldset>

    </div>
  )
}
