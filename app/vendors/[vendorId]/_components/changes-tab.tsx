'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowRight, Plus, Minus, RefreshCw } from 'lucide-react'
import type { VendorDiff, FieldChange } from '@/lib/vendor/vendor-diff'

interface ChangesTabProps {
  diff: VendorDiff
  submittedBy: string
  submittedAt: Date | string
}

const VENDOR_FIELD_LABELS: Record<string, string> = {
  businessName: 'Business Name',
  natureOfBusiness: 'Nature of Business',
  isGstCorporateTaxpayer: 'GST Corporate Taxpayer',
  gstLegalName: 'GST Legal Name',
  gstTradeName: 'GST Trade Name',
  gstStatus: 'GST Status',
  gstRegistrationDate: 'GST Registration Date',
  gstBusinessType: 'GST Business Type',
  gstAddress: 'GST Address',
  gstCity: 'GST City',
  gstState: 'GST State',
  gstPincode: 'GST Pincode',
  gstVerified: 'GST Verified',
  panNumber: 'PAN Number',
  isRegisteredMsme: 'Registered MSME',
  msmeNumber: 'MSME Number',
  msmeType: 'MSME Type',
  website: 'Website',
}

const PROFILE_FIELD_LABELS: Record<string, string> = {
  businessAddress: 'Business Address',
  businessCity: 'Business City',
  businessState: 'Business State',
  businessPostalCode: 'Business Postal Code',
  companyEmail: 'Company Email',
  companyPhone: 'Company Phone',
  customerContact: 'Customer Contact',
  paymentFrequency: 'Payment Frequency',
  paygroup: 'Paygroup',
  natureOfExperience: 'Nature of Experience',
  eInvoice: 'e-Invoice',
  isExistingKotakVendor: 'Existing Kotak Vendor',
  kotakGroupCompanyId: 'Kotak Group Company',
  isRelatedToBroker: 'Related to Broker',
  brokerId: 'Broker ID',
  brokerName: 'Broker Name',
  isRelatedToEmployee: 'Related to Employee',
  relatedEmployeeId: 'Related Employee ID',
  relatedEmployeeName: 'Related Employee Name',
  backgroundChecksPerformed: 'Background Checks Performed',
  backgroundChecksRemarks: 'Background Check Remarks',
  isVendorReferred: 'Vendor Referred',
  referredByEmployeeId: 'Referred By Employee ID',
  referredByEmployeeName: 'Referred By Employee Name',
  reasonForVendorSelection: 'Reason for Vendor Selection',
}

function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return String(v)
}

function ScalarRow({ label, change }: { label: string; change: FieldChange }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto_minmax(0,2fr)] items-center gap-3 py-2 text-sm border-b last:border-0">
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground line-through truncate">
        {formatValue(change.old)}
      </span>
      <ArrowRight className="size-4 text-muted-foreground shrink-0" />
      <span className="font-medium truncate">{formatValue(change.new)}</span>
      <span className="sr-only">
        {label} changed from {formatValue(change.old)} to {formatValue(change.new)}
      </span>
    </div>
  )
}

function ScalarSection({
  title,
  entries,
  labels,
}: {
  title: string
  entries: Record<string, FieldChange>
  labels: Record<string, string>
}) {
  const keys = Object.keys(entries)
  if (keys.length === 0) return null
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{title}</CardTitle>
          <Badge variant="secondary">
            {keys.length} change{keys.length === 1 ? '' : 's'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {keys.map((k) => (
            <ScalarRow key={k} label={labels[k] ?? k} change={entries[k]} />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function ContactsSection({ data }: { data: VendorDiff['contacts'] }) {
  const total =
    data.added.length +
    data.removed.length +
    data.modified.reduce((s, m) => s + Object.keys(m.fields).length, 0)
  if (total === 0) return null
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Contacts</CardTitle>
          <Badge variant="secondary">
            {total} change{total === 1 ? '' : 's'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {data.added.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-green-700 font-medium">
              <Plus className="size-4" /> Added
            </div>
            {data.added.map((c) => (
              <div key={c.email} className="pl-6 text-muted-foreground">
                {c.contactName} · {c.email} · {c.phoneNumber}
                {c.isPrimary ? ' · Primary' : ''}
              </div>
            ))}
          </div>
        )}
        {data.removed.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-700 font-medium">
              <Minus className="size-4" /> Removed
            </div>
            {data.removed.map((c) => (
              <div key={c.email} className="pl-6 text-muted-foreground line-through">
                {c.contactName} · {c.email} · {c.phoneNumber}
              </div>
            ))}
          </div>
        )}
        {data.modified.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-amber-700 font-medium">
              <RefreshCw className="size-4" /> Modified
            </div>
            {data.modified.map((m) => (
              <div key={m.identity} className="pl-6 space-y-1">
                <div className="text-xs text-muted-foreground">{m.identity}</div>
                {Object.entries(m.fields).map(([f, change]) => (
                  <ScalarRow key={f} label={f} change={change} />
                ))}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function BankAccountsSection({ data }: { data: VendorDiff['bankAccounts'] }) {
  const total =
    data.added.length +
    data.removed.length +
    data.modified.reduce((s, m) => s + Object.keys(m.fields).length, 0)
  if (total === 0) return null
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Bank Accounts</CardTitle>
          <Badge variant="secondary">
            {total} change{total === 1 ? '' : 's'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {data.added.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-green-700 font-medium">
              <Plus className="size-4" /> Added
            </div>
            {data.added.map((a) => (
              <div key={a.accountNumber} className="pl-6 text-muted-foreground">
                {a.bankName} · {a.accountNumber} · {a.ifscCode} ({a.accountHolderName})
              </div>
            ))}
          </div>
        )}
        {data.removed.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-700 font-medium">
              <Minus className="size-4" /> Removed
            </div>
            {data.removed.map((a) => (
              <div key={a.accountNumber} className="pl-6 text-muted-foreground line-through">
                {a.bankName} · {a.accountNumber} · {a.ifscCode}
              </div>
            ))}
          </div>
        )}
        {data.modified.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-amber-700 font-medium">
              <RefreshCw className="size-4" /> Modified
            </div>
            {data.modified.map((m) => (
              <div key={m.identity} className="pl-6 space-y-1">
                <div className="text-xs text-muted-foreground">Account {m.identity}</div>
                {Object.entries(m.fields).map(([f, change]) => (
                  <ScalarRow key={f} label={f} change={change} />
                ))}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function DocumentsSection({ data }: { data: VendorDiff['documents'] }) {
  const total = data.added.length + data.removed.length + data.replaced.length
  if (total === 0) return null
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Documents</CardTitle>
          <Badge variant="secondary">
            {total} change{total === 1 ? '' : 's'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {data.added.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-green-700 font-medium">
              <Plus className="size-4" /> Added
            </div>
            {data.added.map((d) => (
              <div key={d.documentTypeId} className="pl-6 text-muted-foreground">
                {d.documentName} · {d.fileName}
              </div>
            ))}
          </div>
        )}
        {data.removed.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-700 font-medium">
              <Minus className="size-4" /> Removed
            </div>
            {data.removed.map((d) => (
              <div key={d.documentTypeId} className="pl-6 text-muted-foreground line-through">
                {d.documentName} · {d.fileName}
              </div>
            ))}
          </div>
        )}
        {data.replaced.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-amber-700 font-medium">
              <RefreshCw className="size-4" /> Replaced
            </div>
            {data.replaced.map((d) => (
              <div
                key={d.documentTypeId}
                className="pl-6 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto_minmax(0,2fr)] items-center gap-3"
              >
                <span className="font-medium">{d.documentName}</span>
                <span className="text-muted-foreground line-through truncate">
                  {d.oldFileName}
                </span>
                <ArrowRight className="size-4 text-muted-foreground shrink-0" />
                <span className="font-medium truncate">{d.newFileName}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function RiskSection({ data }: { data: VendorDiff['risk'] }) {
  const answerKeys = Object.keys(data.answers)
  const totalChanged =
    answerKeys.length +
    (data.totalScore.old !== data.totalScore.new ? 1 : 0) +
    (data.category.old !== data.category.new ? 1 : 0)
  if (totalChanged === 0) return null
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Risk Assessment</CardTitle>
          <Badge variant="secondary">
            {totalChanged} change{totalChanged === 1 ? '' : 's'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {data.totalScore.old !== data.totalScore.new && (
            <ScalarRow
              label="Total Score"
              change={{ old: data.totalScore.old, new: data.totalScore.new }}
            />
          )}
          {data.category.old !== data.category.new && (
            <ScalarRow
              label="Category"
              change={{ old: data.category.old, new: data.category.new }}
            />
          )}
          {answerKeys.map((k) => (
            <ScalarRow key={k} label={k} change={data.answers[k]} />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export function ChangesTab({ diff, submittedBy, submittedAt }: ChangesTabProps) {
  const submittedDate = submittedAt instanceof Date ? submittedAt : new Date(submittedAt)
  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {diff.meta.changedFieldCount} field{diff.meta.changedFieldCount === 1 ? '' : 's'} changed
        {' · '}submitted by {submittedBy} on {submittedDate.toLocaleString()}
      </div>
      <ScalarSection title="Vendor Details" entries={diff.vendor} labels={VENDOR_FIELD_LABELS} />
      <ScalarSection title="Profile" entries={diff.profile} labels={PROFILE_FIELD_LABELS} />
      <ContactsSection data={diff.contacts} />
      <BankAccountsSection data={diff.bankAccounts} />
      <DocumentsSection data={diff.documents} />
      <RiskSection data={diff.risk} />
    </div>
  )
}
