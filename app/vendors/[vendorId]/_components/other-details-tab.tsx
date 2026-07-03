import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'

interface OtherDetailsTabProps {
  profile: {
    paymentFrequency: string | null
    isExistingKotakVendor: boolean | null
    kotakGroupCompany: { name: string } | null
    isRelatedToBroker: boolean | null
    brokerName: string | null
    isRelatedToEmployee: boolean | null
    relatedEmployeeName: string | null
    backgroundChecksPerformed: boolean | null
    backgroundChecksRemarks: string | null
    isVendorReferred: boolean | null
    referredByEmployeeName: string | null
    reasonForVendorSelection: string | null
  } | null
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  const display =
    value === null || value === undefined || value === ''
      ? <span className="text-muted-foreground">Not provided</span>
      : value
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium">{display}</p>
    </div>
  )
}

function YesNoBadge({ value }: { value: boolean | null | undefined }) {
  if (value === null || value === undefined)
    return <Badge variant="outline">Not set</Badge>
  return <Badge variant={value ? 'default' : 'secondary'}>{value ? 'Yes' : 'No'}</Badge>
}

export function OtherDetailsTab({ profile }: OtherDetailsTabProps) {
  if (!profile) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">Profile not yet captured</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Other Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Payment Frequency */}
        <Field label="Payment Frequency" value={profile.paymentFrequency} />

        <Separator />

        {/* Existing Kotak Vendor */}
        <div className="space-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Existing vendor at Kotak group company</p>
            <div className="mt-1">
              <YesNoBadge value={profile.isExistingKotakVendor} />
            </div>
          </div>
          {profile.isExistingKotakVendor && (
            <Field label="Kotak Group Company" value={profile.kotakGroupCompany?.name} />
          )}
        </div>

        <Separator />

        {/* Related to Broker */}
        <div className="space-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Related to broker</p>
            <div className="mt-1">
              <YesNoBadge value={profile.isRelatedToBroker} />
            </div>
          </div>
          {profile.isRelatedToBroker && (
            <Field label="Broker" value={profile.brokerName} />
          )}
        </div>

        <Separator />

        {/* Related to Employee */}
        <div className="space-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Related to employee</p>
            <div className="mt-1">
              <YesNoBadge value={profile.isRelatedToEmployee} />
            </div>
          </div>
          {profile.isRelatedToEmployee && (
            <Field label="Employee" value={profile.relatedEmployeeName} />
          )}
        </div>

        <Separator />

        {/* Background Checks */}
        <div className="space-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Background checks performed</p>
            <div className="mt-1">
              <YesNoBadge value={profile.backgroundChecksPerformed} />
            </div>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Remarks</p>
            <p className="font-medium whitespace-pre-wrap">{profile.backgroundChecksRemarks || <span className="text-muted-foreground">Not provided</span>}</p>
          </div>
        </div>

        <Separator />

        {/* Vendor Referred */}
        <div className="space-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Vendor referred</p>
            <div className="mt-1">
              <YesNoBadge value={profile.isVendorReferred} />
            </div>
          </div>
          {profile.isVendorReferred && (
            <Field label="Referring Employee" value={profile.referredByEmployeeName} />
          )}
        </div>

        <Separator />

        {/* Reason for Vendor Selection */}
        <div>
          <p className="text-sm text-muted-foreground">Reason for vendor selection</p>
          <p className="font-medium whitespace-pre-wrap">{profile.reasonForVendorSelection || <span className="text-muted-foreground">Not provided</span>}</p>
        </div>
      </CardContent>
    </Card>
  )
}
