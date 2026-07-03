import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2 } from 'lucide-react'

interface VendorDetailsTabProps {
  vendor: {
    isGstCorporateTaxpayer: boolean
    gstNumber: string | null
    gstVerified: boolean
    gstLegalName: string | null
    gstTradeName: string | null
    gstStatus: string | null
    gstRegistrationDate: Date | null
    gstBusinessType: string | null
    gstAddress: string | null
    gstCity: string | null
    gstState: string | null
    gstPincode: string | null
    website: string | null
    panNumber: string
    panHolderName: string
    isRegisteredMsme: boolean
    msmeNumber: string | null
    msmeType: string | null
    createdAt: Date
    updatedAt: Date
    profile: {
      companyEmail: string | null
      companyPhone: string | null
    } | null
  }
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

export function VendorDetailsTab({ vendor }: VendorDetailsTabProps) {
  const formatMsmeType = (type: string | null) => {
    if (!type) return null
    return type.charAt(0) + type.slice(1).toLowerCase()
  }

  return (
    <div className="space-y-4">
      {/* GST Information */}
      <Card className={vendor.gstVerified ? 'border-green-200 bg-green-50' : ''}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            GST Information
            {vendor.gstVerified && (
              <Badge className="bg-green-100 text-green-800">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Verified
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">GST Corporate Tax payer?</p>
              <div className="mt-1">
                <YesNoBadge value={vendor.isGstCorporateTaxpayer} />
              </div>
            </div>
            <Field label="GST Number" value={vendor.gstNumber} />
            <Field label="GST Legal Name" value={vendor.gstLegalName} />
            <Field label="GST Trade Name" value={vendor.gstTradeName} />
            <div>
              <p className="text-sm text-muted-foreground">GST Status</p>
              {vendor.gstStatus ? (
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  vendor.gstStatus === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {vendor.gstStatus}
                </span>
              ) : (
                <span className="text-muted-foreground">Not provided</span>
              )}
            </div>
            <Field 
              label="GST Registration Date" 
              value={vendor.gstRegistrationDate ? new Date(vendor.gstRegistrationDate).toLocaleDateString() : null} 
            />
            <Field label="Business Type" value={vendor.gstBusinessType} />
            <div className="md:col-span-2">
              <Field label="Registered Address" value={
                vendor.gstAddress && vendor.gstCity && vendor.gstState && vendor.gstPincode
                  ? `${vendor.gstAddress}, ${vendor.gstCity}, ${vendor.gstState} - ${vendor.gstPincode}`
                  : vendor.gstAddress
              } />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Company Contact */}
      <Card>
        <CardHeader>
          <CardTitle>Company Contact</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Website" value={vendor.website} />
            <Field label="Company Email" value={vendor.profile?.companyEmail} />
            <Field label="Company Phone" value={vendor.profile?.companyPhone} />
          </div>
        </CardContent>
      </Card>

      {/* MSME Details */}
      <Card>
        <CardHeader>
          <CardTitle>MSME Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Registered as MSME?</p>
              <div className="mt-1">
                <YesNoBadge value={vendor.isRegisteredMsme} />
              </div>
            </div>
            {vendor.isRegisteredMsme && (
              <>
                <Field label="MSME Registration Number" value={vendor.msmeNumber} />
                <Field label="MSME Type" value={formatMsmeType(vendor.msmeType)} />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* PAN Information */}
      <Card>
        <CardHeader>
          <CardTitle>PAN Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="PAN Number" value={vendor.panNumber} />
            <Field label="PAN Holder Name" value={vendor.panHolderName} />
          </div>
        </CardContent>
      </Card>

      {/* Timestamps */}
      <Card>
        <CardHeader>
          <CardTitle>Timestamps</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Created At" value={new Date(vendor.createdAt).toLocaleString()} />
            <Field label="Updated At" value={new Date(vendor.updatedAt).toLocaleString()} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
