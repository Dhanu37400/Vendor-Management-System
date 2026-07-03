'use client'

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, Search, CheckCircle2, AlertCircle } from 'lucide-react'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import { InviteVendorDialog } from './invite-vendor-dialog'

interface Step1Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
  hideInvite?: boolean
  readOnly?: boolean
  gstNumberReadOnly?: boolean
  vendorIdForVerification?: string
  skipGstDuplicateCheck?: boolean
  hideGstVerifyButton?: boolean
}

interface GSTDetails {
  gstNumber: string
  legalName: string
  tradeName: string
  status: string
  registrationDate: string
  businessType: string
  address: string
  city: string
  state: string
  pincode: string
  panNumber?: string
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
]

const BUSINESS_TYPES = [
  'Proprietorship', 'Partnership', 'Private Limited Company', 'Public Limited Company',
  'Limited Liability Partnership (LLP)', 'One Person Company (OPC)',
  'Hindu Undivided Family (HUF)', 'Trust', 'Society', 'Government Entity'
]

export function Step1TaxInformation({
  data,
  onUpdate,
  error,
  hideInvite,
  readOnly,
  gstNumberReadOnly,
  vendorIdForVerification,
  skipGstDuplicateCheck,
  hideGstVerifyButton,
}: Step1Props) {
  const [isGstCorporateTaxpayer, setIsGstCorporateTaxpayer] = useState(data.isGstCorporateTaxpayer ?? true)
  const [gstNumber, setGstNumber] = useState(data.gstNumber || '')
  const [loading, setLoading] = useState(false)
  const [gstError, setGstError] = useState('')
  const [gstDetails, setGstDetails] = useState<GSTDetails | null>(
    data.gstVerified && data.gstNumber ? {
      gstNumber: data.gstNumber,
      legalName: data.gstLegalName || '',
      tradeName: data.gstTradeName || '',
      status: data.gstStatus || '',
      registrationDate: data.gstRegistrationDate || '',
      businessType: data.gstBusinessType || '',
      address: data.gstAddress || '',
      city: data.gstCity || '',
      state: data.gstState || '',
      pincode: data.gstPincode || '',
      panNumber: data.panNumber || '',
    } : null
  )
  // Activate flow (skipGstDuplicateCheck) forces a fresh verification this session,
  // so start unverified — same as create: enabled "Verify GST" → click → disabled "Verified".
  const [gstVerified, setGstVerified] = useState(skipGstDuplicateCheck ? false : (data.gstVerified || false))

  const handleGSTSearch = async () => {
    setGstError('')
    setGstDetails(null)

    if (!gstNumber || gstNumber.length !== 15) {
      setGstError('Please enter a valid 15-character GST number')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/gst/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gstin: gstNumber.toUpperCase(),
          ...(vendorIdForVerification ? { vendorId: vendorIdForVerification } : {}),
          ...(skipGstDuplicateCheck ? { skipDuplicateCheck: true } : {}),
        })
      })

      const result = await response.json()

      if (!response.ok) {
        setGstError(result.error || 'Failed to verify GST number')
        return
      }

      const details: GSTDetails = {
        gstNumber: result.gstin,
        legalName: result.legalName,
        tradeName: result.tradeName || '',
        status: result.status,
        registrationDate: result.registrationDate,
        businessType: result.businessType,
        address: result.address.fullAddress,
        city: result.address.city || result.address.district,
        state: result.address.state,
        pincode: result.address.pincode,
        panNumber: result.panNumber,
      }
      setGstDetails(details)
      setGstVerified(true)

      // Auto-populate form data
      onUpdate({
        gstNumber: details.gstNumber,
        gstVerified: true,
        gstLegalName: details.legalName,
        gstTradeName: details.tradeName,
        gstStatus: details.status,
        gstRegistrationDate: details.registrationDate,
        gstBusinessType: details.businessType,
        gstAddress: details.address,
        gstCity: details.city,
        gstState: details.state,
        gstPincode: details.pincode,
        businessAddress: details.address,
        businessCity: details.city,
        businessState: details.state,
        businessPostalCode: details.pincode,
        panNumber: details.panNumber || data.panNumber || '',
      })
    } catch (err) {
      setGstError('Failed to connect to GST verification service')
    } finally {
      setLoading(false)
    }
  }

  const handleGstCorporateTaxpayerChange = (value: string) => {
    const isCorporate = value === 'yes'
    setIsGstCorporateTaxpayer(isCorporate)
    onUpdate({ isGstCorporateTaxpayer: isCorporate })

    // Reset GST fields when switching
    if (!isCorporate) {
      setGstVerified(false)
      setGstDetails(null)
      setGstNumber('')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Tax Information</h3>
        <p className="text-sm text-muted-foreground">
          {readOnly
            ? 'Vendor-submitted tax details (read-only)'
            : 'Provide GST and tax details for vendor registration'}
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <fieldset disabled={readOnly} className="space-y-6 disabled:opacity-90">
      {/* GST Corporate Taxpayer Toggle */}
      <div className="space-y-3">
        <Label>GST Corporate Tax payer? *</Label>
        <RadioGroup
          value={isGstCorporateTaxpayer ? 'yes' : 'no'}
          onValueChange={handleGstCorporateTaxpayerChange}
          className="flex gap-4"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="gst-yes" />
            <Label htmlFor="gst-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="gst-no" />
            <Label htmlFor="gst-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        <p className="text-xs text-muted-foreground">
          Select "Yes" if vendor is a GST-registered corporate taxpayer for automatic verification
        </p>
      </div>

      {/* GST Verification Section (if Corporate Taxpayer = Yes) */}
      {isGstCorporateTaxpayer && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="gstNumber">GST Number (Optional but Recommended)</Label>
            <div className="flex gap-2">
              <Input
                id="gstNumber"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                placeholder="27AABCT9205K1Z0"
                maxLength={15}
                readOnly={gstNumberReadOnly}
                aria-readonly={gstNumberReadOnly || undefined}
                disabled={loading || (!gstNumberReadOnly && gstVerified)}
                className={`flex-1 ${gstNumberReadOnly ? 'cursor-not-allowed bg-muted/50' : ''}`}
              />
              {!hideGstVerifyButton && (
                <Button
                  type="button"
                  onClick={handleGSTSearch}
                  disabled={
                    loading ||
                    ((!gstNumberReadOnly || skipGstDuplicateCheck) && gstVerified) ||
                    !gstNumber
                  }
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : gstVerified && (!gstNumberReadOnly || skipGstDuplicateCheck) ? (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Verified
                    </>
                  ) : (
                    <>
                      <Search className="mr-2 h-4 w-4" />
                      {gstNumberReadOnly ? 'Re-verify GST' : 'Verify GST'}
                    </>
                  )}
                </Button>
              )}
            </div>
            {gstError && (
              <p className="text-sm text-destructive">{gstError}</p>
            )}
            <p className="text-xs text-muted-foreground">
              {hideGstVerifyButton
                ? 'GST number cannot be changed.'
                : gstNumberReadOnly
                ? 'GST number is locked. You can re-verify to refresh the latest details.'
                : 'Verifying GST will auto-populate business name, address, and PAN details'}
            </p>
          </div>

          {gstVerified && gstDetails && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 mb-4">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <h4 className="font-semibold text-green-900">GST Details Verified</h4>
                  <Badge className="ml-auto bg-green-100 text-green-800">
                    {gstDetails.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-muted-foreground">Legal Name:</span>
                    <p className="font-medium">{gstDetails.legalName}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Trade Name:</span>
                    <p className="font-medium">{gstDetails.tradeName || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Registration Date:</span>
                    <p className="font-medium">
                      {new Date(gstDetails.registrationDate).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Business Type:</span>
                    <p className="font-medium">{gstDetails.businessType}</p>
                  </div>
                  <div className="md:col-span-2">
                    <span className="text-muted-foreground">Registered Address:</span>
                    <p className="font-medium">
                      {gstDetails.address}, {gstDetails.city}, {gstDetails.state} - {gstDetails.pincode}
                    </p>
                  </div>
                </div>
                {!gstNumberReadOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setGstVerified(false)
                      setGstDetails(null)
                      setGstNumber('')
                    }}
                  >
                    Change GST Number
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Manual GST Entry Section (if Corporate Taxpayer = No) */}
      {!isGstCorporateTaxpayer && (
        <div className="space-y-4 p-4 bg-gray-50 rounded-md border border-gray-200">
          <h4 className="font-medium text-sm">Manual GST Entry</h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="gstLegalName">Legal Name *</Label>
              <Input
                id="gstLegalName"
                value={data.gstLegalName || ''}
                onChange={(e) => onUpdate({ gstLegalName: e.target.value })}
                placeholder="Enter legal business name"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gstTradeName">Trade Name</Label>
              <Input
                id="gstTradeName"
                value={data.gstTradeName || ''}
                onChange={(e) => onUpdate({ gstTradeName: e.target.value })}
                placeholder="Enter trade name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gstBusinessType">Business Type *</Label>
            <Select
              value={data.gstBusinessType || ''}
              onValueChange={(value) => onUpdate({ gstBusinessType: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select business type" />
              </SelectTrigger>
              <SelectContent>
                {BUSINESS_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="businessAddress">Address *</Label>
            <Textarea
              id="businessAddress"
              value={data.businessAddress || ''}
              onChange={(e) => onUpdate({ businessAddress: e.target.value })}
              placeholder="Enter complete business address"
              rows={3}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="businessCity">City *</Label>
              <Input
                id="businessCity"
                value={data.businessCity || ''}
                onChange={(e) => onUpdate({ businessCity: e.target.value })}
                placeholder="Enter city"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="businessState">State *</Label>
              <Select
                value={data.businessState || ''}
                onValueChange={(value) => onUpdate({ businessState: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  {INDIAN_STATES.map((state) => (
                    <SelectItem key={state} value={state}>
                      {state}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="businessPostalCode">Pincode *</Label>
              <Input
                id="businessPostalCode"
                value={data.businessPostalCode || ''}
                onChange={(e) => onUpdate({ businessPostalCode: e.target.value })}
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>
          </div>
        </div>
      )}

      {/* Website Field */}
      <div className="space-y-2">
        <Label htmlFor="website">Company Website</Label>
        <Input
          id="website"
          type="url"
          value={data.website || ''}
          onChange={(e) => onUpdate({ website: e.target.value })}
          placeholder="https://www.example.com"
        />
        <p className="text-xs text-muted-foreground">
          Enter the company's official website URL
        </p>
      </div>

      {/* Company Contact Information */}
      <div className="space-y-4">
        <h4 className="font-medium">Company Contact Information</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="companyEmail">Company Email *</Label>
            <Input
              id="companyEmail"
              type="email"
              value={data.companyEmail || ''}
              onChange={(e) => onUpdate({ companyEmail: e.target.value })}
              placeholder="info@company.com"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyPhone">Company Phone *</Label>
            <Input
              id="companyPhone"
              type="tel"
              value={data.companyPhone || ''}
              onChange={(e) => onUpdate({ companyPhone: e.target.value })}
              placeholder="+91 1234567890"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="customerContact">Customer Contact *</Label>
          <Input
            id="customerContact"
            value={data.customerContact || ''}
            onChange={(e) => onUpdate({ customerContact: e.target.value })}
            placeholder="Name of primary point-of-contact"
            required
          />
          <p className="text-xs text-muted-foreground">
            Person who will represent the vendor for procurement correspondence
          </p>
        </div>
      </div>

      {/* PAN Information */}
      <div className="space-y-4">
        <h4 className="font-medium">PAN Information *</h4>
        <div className="space-y-2">
          <Label htmlFor="panNumber">PAN Number *</Label>
          <Input
            id="panNumber"
            value={data.panNumber || ''}
            onChange={(e) => onUpdate({ panNumber: e.target.value.toUpperCase() })}
            placeholder="AAAAA0000A"
            maxLength={10}
            required
            disabled={gstVerified && !!gstDetails?.panNumber}
          />
          {gstVerified && gstDetails?.panNumber && (
            <p className="text-xs text-muted-foreground">
              Auto-filled from GST details
            </p>
          )}
        </div>
      </div>

      </fieldset>

      {/* Invite Vendor to Self-Register */}
      {!hideInvite && !readOnly && (
        <Card>
          <CardHeader>
            <CardTitle>Invite vendor to complete this registration</CardTitle>
            <CardDescription>
              Skip filling Steps 2-5 yourself by sending the vendor a link to self-complete bank,
              paygroup, and document details. The data you capture in this step will be saved
              against the vendor&apos;s draft record.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InviteVendorDialog data={data} gstVerified={gstVerified} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
