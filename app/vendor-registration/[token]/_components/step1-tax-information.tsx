'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, Info, Lock } from 'lucide-react'
import { GSTReadOnlyDisplay } from './gst-readonly-display'
import type { LockedVendorData } from './locked-vendor-data'

interface Step1Props {
  lockedData: LockedVendorData
  error?: string
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1 text-sm text-muted-foreground">
        {label} <Lock className="h-3 w-3" />
      </Label>
      <Input value={value} disabled className="bg-muted" />
    </div>
  )
}

export function Step1TaxInformation({ lockedData, error }: Step1Props) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Tax Information</h3>
        <p className="text-sm text-muted-foreground">
          Pre-verified details captured by the inviting employee
        </p>
      </div>

      <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-md text-sm text-blue-900">
        <Info className="h-4 w-4 mt-0.5 shrink-0" />
        <p>
          These details were captured by the inviting employee and cannot be
          changed here. Contact support if anything is incorrect.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <GSTReadOnlyDisplay
        gstNumber={lockedData.gstNumber}
        gstLegalName={lockedData.gstLegalName}
        gstTradeName={lockedData.gstTradeName ?? undefined}
        gstStatus={lockedData.gstStatus}
        gstRegistrationDate={lockedData.gstRegistrationDate}
        gstBusinessType={lockedData.gstBusinessType}
        gstAddress={lockedData.gstAddress}
        gstCity={lockedData.gstCity}
        gstState={lockedData.gstState}
        gstPincode={lockedData.gstPincode}
        verifiedAt={lockedData.gstVerifiedAt ?? undefined}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">PAN Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ReadOnlyField label="PAN Number" value={lockedData.panNumber} />
            <ReadOnlyField label="PAN Holder Name" value={lockedData.panHolderName} />
          </div>
        </CardContent>
      </Card>

      {lockedData.website && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Website</CardTitle>
          </CardHeader>
          <CardContent>
            <ReadOnlyField label="Website" value={lockedData.website} />
          </CardContent>
        </Card>
      )}

      {!lockedData.isGstCorporateTaxpayer && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Business Address</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <ReadOnlyField
                  label="Address"
                  value={lockedData.businessAddress ?? '—'}
                />
              </div>
              <ReadOnlyField label="City" value={lockedData.businessCity ?? '—'} />
              <ReadOnlyField
                label="State"
                value={lockedData.businessState ?? '—'}
              />
              <ReadOnlyField
                label="Postal Code"
                value={lockedData.businessPostalCode ?? '—'}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Company Contact</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ReadOnlyField label="Company Email" value={lockedData.companyEmail} />
            <ReadOnlyField label="Company Phone" value={lockedData.companyPhone} />
            <div className="md:col-span-2">
              <ReadOnlyField
                label="Customer Contact"
                value={lockedData.customerContact}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
