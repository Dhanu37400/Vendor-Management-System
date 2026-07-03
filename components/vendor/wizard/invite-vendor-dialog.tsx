'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Mail, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import { inviteVendorFromGST } from '@/app/vendors/create/actions'

interface InviteVendorDialogProps {
  data: Partial<VendorCreationWizardData>
  gstVerified: boolean
}

/**
 * Mirrors the field-level required checks in
 * vendor-creation-wizard.tsx:validateStep(case 1) (lines 62-92).
 * If that wizard validation diverges, update this in lockstep.
 */
function computeMissing(data: Partial<VendorCreationWizardData>): string[] {
  const missing: string[] = []
  if (!data.panNumber) missing.push('PAN number')
  if (!data.companyEmail) missing.push('Company email')
  if (!data.companyPhone) missing.push('Company phone')
  if (!data.customerContact) missing.push('Customer contact')
  if (!data.isGstCorporateTaxpayer) {
    if (!data.gstLegalName) missing.push('Legal name')
    if (!data.gstBusinessType) missing.push('Business type')
    if (!data.businessAddress) missing.push('Business address')
    if (!data.businessCity) missing.push('City')
    if (!data.businessState) missing.push('State')
    if (!data.businessPostalCode) missing.push('Pincode')
  }
  if (data.isRegisteredMsme && data.msmeRegistrationNumber && !data.msmeType) {
    missing.push('MSME type')
  }
  return missing
}

export function InviteVendorDialog({ data, gstVerified }: InviteVendorDialogProps) {
  const [open, setOpen] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const missing = useMemo(() => computeMissing(data), [data])
  const isActive = data.gstStatus === 'Active'

  const disabledReason: string | null = useMemo(() => {
    if (!gstVerified) return 'Verify GST first'
    if (!isActive) return 'GST status must be Active to invite'
    if (missing.length > 0) return 'Complete all required Step 1 fields to invite'
    return null
  }, [gstVerified, isActive, missing])

  const canInvite = disabledReason === null

  const openDialog = () => {
    setRecipientEmail(data.companyEmail ?? '')
    setError(null)
    setOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const fd = new FormData()
      fd.append('invitationEmail', recipientEmail)
      fd.append('gstNumber', data.gstNumber ?? '')
      fd.append('gstLegalName', data.gstLegalName ?? '')
      fd.append('gstTradeName', data.gstTradeName ?? '')
      fd.append('gstStatus', data.gstStatus ?? '')
      fd.append('gstRegistrationDate', data.gstRegistrationDate ?? '')
      fd.append('gstBusinessType', data.gstBusinessType ?? '')
      fd.append('gstAddress', data.gstAddress ?? '')
      fd.append('gstCity', data.gstCity ?? '')
      fd.append('gstState', data.gstState ?? '')
      fd.append('gstPincode', data.gstPincode ?? '')
      fd.append('isGstCorporateTaxpayer', String(data.isGstCorporateTaxpayer ?? true))
      fd.append('panNumber', data.panNumber ?? '')
      fd.append('companyEmail', data.companyEmail ?? '')
      fd.append('companyPhone', data.companyPhone ?? '')
      fd.append('customerContact', data.customerContact ?? '')
      fd.append('businessAddress', data.businessAddress ?? '')
      fd.append('businessCity', data.businessCity ?? '')
      fd.append('businessState', data.businessState ?? '')
      fd.append('businessPostalCode', data.businessPostalCode ?? '')
      fd.append('isRegisteredMsme', String(data.isRegisteredMsme ?? false))
      fd.append('msmeRegistrationNumber', data.msmeRegistrationNumber ?? '')
      fd.append('msmeType', data.msmeType ?? '')
      fd.append('website', data.website ?? '')

      try {
        const result = await inviteVendorFromGST(fd)
        if (!result.success) {
          const fieldDetails = result.fieldErrors
            ? Object.entries(result.fieldErrors)
                .flatMap(([field, msgs]) => (msgs ?? []).map(m => `${field}: ${m}`))
                .join(' · ')
            : ''
          setError(fieldDetails ? `${result.error} ${fieldDetails}` : result.error)
          return
        }
        setOpen(false)
        router.push('/vendors/invitations?success=invited')
      } catch (err) {
        console.error('Invitation error:', err)
        setError('Something went wrong sending the invitation. Please try again.')
      }
    })
  }

  const triggerButton = (
    <Button
      type="button"
      variant="outline"
      disabled={!canInvite}
      onClick={canInvite ? openDialog : undefined}
    >
      <Mail className="mr-2 h-4 w-4" />
      Invite Vendor to Self-Register
    </Button>
  )

  return (
    <div className="space-y-2">
      {canInvite ? (
        triggerButton
      ) : (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0}>{triggerButton}</span>
            </TooltipTrigger>
            <TooltipContent>{disabledReason}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

      {!canInvite && missing.length > 0 && gstVerified && isActive && (
        <ul className="list-disc pl-5 text-xs text-kotak-blue">
          <li className="list-none mb-1 font-medium">Missing:</li>
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Invite vendor to complete registration</DialogTitle>
              <DialogDescription>
                We&apos;ll save the data captured in Step 1 against a draft vendor record
                and send the vendor a link to complete bank, paygroup, and document details.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-4 text-sm">
              <div className="space-y-1 rounded-md bg-kotak-grey3 p-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="font-medium">GST {data.gstNumber}</span>
                  <Badge className="ml-auto bg-green-100 text-green-800">{data.gstStatus}</Badge>
                </div>
                <div>
                  <span className="text-kotak-blue">Legal Name: </span>
                  {data.gstLegalName}
                </div>
                <div>
                  <span className="text-kotak-blue">PAN: </span>
                  {data.panNumber}
                </div>
                <div>
                  <span className="text-kotak-blue">Company Email: </span>
                  {data.companyEmail}
                </div>
                <div>
                  <span className="text-kotak-blue">Company Phone: </span>
                  {data.companyPhone}
                </div>
                <div>
                  <span className="text-kotak-blue">Customer Contact: </span>
                  {data.customerContact}
                </div>
                {data.isRegisteredMsme && data.msmeRegistrationNumber && (
                  <div>
                    <span className="text-kotak-blue">MSME: </span>
                    {data.msmeRegistrationNumber} ({data.msmeType})
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="invite-recipient">Send invitation link to *</Label>
                <Input
                  id="invite-recipient"
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  required
                  placeholder="vendor@example.com"
                />
                <p className="text-xs text-kotak-blue">
                  Pre-filled from Company Email. May differ — this is where the registration link is sent.
                </p>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-md bg-kotak-red/10 p-3 text-kotak-red">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || !recipientEmail}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  'Send Invitation'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
