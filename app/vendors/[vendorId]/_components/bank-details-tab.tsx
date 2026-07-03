import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, AlertTriangle, XCircle, AlertCircle, Loader2 } from 'lucide-react'
import type { BankVerificationStatus } from '@/lib/integrations/razorpay/razorpay-verification'

interface BankDetailsTabProps {
  accounts: Array<{
    id: string
    bankName: string
    accountHolderName: string
    accountNumber: string
    ifscCode: string
    accountType: string
    address: string | null
    city: string | null
    pinCode: string | null
    crn: string | null
    bankMaster: { name: string } | null
    state: { name: string } | null
    verificationStatus?: BankVerificationStatus
    registeredName?: string | null
    nameMatchScore?: number | null
    verifiedAt?: Date | null
    verificationFailureReason?: string | null
  }>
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

function VerificationPill({ status }: { status: BankVerificationStatus | undefined }) {
  if (!status || status === 'NOT_VERIFIED') {
    return <Badge variant="outline">Not verified</Badge>
  }
  if (status === 'PENDING') {
    return (
      <Badge variant="secondary">
        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
        Verifying…
      </Badge>
    )
  }
  if (status === 'VERIFIED') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3 mr-1" />
        Verified
      </Badge>
    )
  }
  if (status === 'NAME_MISMATCH') {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3 w-3 mr-1" />
        Name mismatch
      </Badge>
    )
  }
  if (status === 'INVALID') {
    return (
      <Badge variant="default">
        <XCircle className="h-3 w-3 mr-1" />
        Invalid account
      </Badge>
    )
  }
  return (
    <Badge variant="default">
      <AlertCircle className="h-3 w-3 mr-1" />
      Verification failed
    </Badge>
  )
}

function VerificationFootnote(account: BankDetailsTabProps['accounts'][number]) {
  const status = account.verificationStatus

  if (!status || status === 'NOT_VERIFIED') return null

  if (status === 'PENDING') {
    return <p className="text-sm text-muted-foreground">Verification in progress with Razorpay…</p>
  }

  if (status === 'VERIFIED' && account.verifiedAt) {
    const dateStr = new Date(account.verifiedAt).toLocaleDateString()
    const holderText = account.registeredName ? ` Bank confirms holder is "${account.registeredName}".` : ''
    const scoreText = account.nameMatchScore != null ? ` Name match: ${account.nameMatchScore}%.` : ''
    return (
      <p className="text-sm text-muted-foreground">
        Verified by Razorpay on {dateStr}.{holderText}{scoreText}
      </p>
    )
  }

  if (status === 'NAME_MISMATCH') {
    return (
      <p className="text-sm text-amber-700 dark:text-amber-400">
        Account exists, but name on file is &quot;{account.registeredName ?? 'unknown'}&quot;
        {account.nameMatchScore != null ? ` (match: ${account.nameMatchScore}%)` : ''}.
      </p>
    )
  }

  if (status === 'INVALID' || status === 'FAILED') {
    return (
      <p className="text-sm text-destructive">
        {account.verificationFailureReason || 'Verification could not be completed.'}
      </p>
    )
  }

  return null
}

export function BankDetailsTab({ accounts }: BankDetailsTabProps) {
  if (accounts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Bank Accounts</CardTitle>
          <CardDescription>Bank account details for payments</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">No bank accounts added yet</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {accounts.map((account) => {
        const bankName = account.bankMaster?.name || account.bankName
        const showCrn = bankName.toLowerCase().includes('kotak') && account.crn

        return (
          <Card key={account.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle>{bankName}</CardTitle>
                <VerificationPill status={account.verificationStatus} />
              </div>
              <VerificationFootnote {...account} />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Bank Name" value={bankName} />
                <Field label="Account Holder Name" value={account.accountHolderName} />
                <Field
                  label="Account Number"
                  value={`${account.accountNumber.slice(0, 4)}****${account.accountNumber.slice(-4)}`}
                />
                <Field label="IFSC Code" value={account.ifscCode} />
                <Field label="Account Type" value={account.accountType} />
                {showCrn && <Field label="CRN" value={account.crn} />}
                {account.registeredName && (
                  <Field label="Registered Name (Bank)" value={account.registeredName} />
                )}
                <div className="md:col-span-2">
                  <Field label="Address" value={account.address} />
                </div>
                <Field label="State" value={account.state?.name} />
                <Field label="City" value={account.city} />
                <Field label="PIN Code" value={account.pinCode} />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
