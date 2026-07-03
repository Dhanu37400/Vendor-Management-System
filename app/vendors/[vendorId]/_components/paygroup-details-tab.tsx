import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Decimal } from '@prisma/client/runtime/library'

interface PaygroupDetailsTabProps {
  vendor: {
    natureOfBusiness: string | null
    profile: {
      paygroup: string | null
      natureOfExperience: string | null
      eInvoice: boolean | null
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

export function PaygroupDetailsTab({ vendor }: PaygroupDetailsTabProps) {
  if (!vendor.profile) {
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
        <CardTitle>Paygroup Details</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Paygroup" value={vendor.profile.paygroup} />
          <Field label="Nature of Business" value={vendor.natureOfBusiness} />
          <Field label="Nature of Experience" value={vendor.profile.natureOfExperience} />
          <div>
            <p className="text-sm text-muted-foreground">E-Invoice</p>
            <div className="mt-1">
              <YesNoBadge value={vendor.profile.eInvoice} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
