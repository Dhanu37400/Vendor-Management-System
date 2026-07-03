import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth/auth'
import { requirePermission } from '@/lib/auth/rbac'
import { PERMISSIONS } from '@/lib/auth/permissions'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { CheckCircle2, XCircle, Send } from 'lucide-react'
import { requestChanges, submitForApproval } from './actions'
import { H1, Body } from '@/components/ui/typography'
import { VENDOR_STATUS } from '@/lib/vendor/vendor-status'

export default async function VendorReviewPage({
  params,
  searchParams
}: {
  params: Promise<{ vendorId: string }>
  searchParams: Promise<{ success?: string; error?: string }>
}) {
  await requirePermission(PERMISSIONS.VENDORS_APPROVE)
  
  const { vendorId } = await params
  const search = await searchParams
  const session = await auth()

  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    include: {
      profile: true,
      contacts: { orderBy: { isPrimary: 'desc' } },
      bankAccounts: true,
      invitations: {
        where: { vendorId: vendorId },
        orderBy: { createdAt: 'desc' },
        take: 1
      }
    }
  })

  if (!vendor) notFound()

  // Only allow review if vendor is in Pending Review status
  if (vendor.status !== VENDOR_STATUS.PENDING_REVIEW) {
    redirect(`/vendors/${vendorId}`)
  }

  const invitation = vendor.invitations[0]

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <H1>Review Vendor Registration</H1>
          <Body>Review vendor information before submitting for approval</Body>
        </div>
        <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">
          Draft - Pending Review
        </Badge>
      </div>

      {search.success && (
        <div className="p-3 bg-green-50 text-green-700 rounded-md text-sm">
          {search.success === 'changes_requested' && 'Changes requested. Vendor has been notified.'}
          {search.success === 'submitted' && 'Vendor submitted for approval workflow.'}
        </div>
      )}
      {search.error && (
        <div className="p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          {decodeURIComponent(search.error)}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Business Details */}
          <Card>
            <CardHeader>
              <CardTitle>Business Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Business Name</p>
                  <p className="font-medium">{vendor.businessName}</p>
                </div>
                {vendor.natureOfBusiness && (
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">Nature of Business</p>
                    <p className="font-medium">{vendor.natureOfBusiness}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* GST Details */}
          <Card className={vendor.gstVerified ? 'border-green-200 bg-green-50' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                GST Details
                {vendor.gstVerified && (
                  <Badge className="bg-green-100 text-green-800">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Verified
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">GST Number</p>
                  <p className="font-medium font-mono">{vendor.gstNumber || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Legal Name</p>
                  <p className="font-medium">{vendor.gstLegalName || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Trade Name</p>
                  <p className="font-medium">{vendor.gstTradeName || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge className="bg-green-100 text-green-800">{vendor.gstStatus || 'N/A'}</Badge>
                </div>
                {vendor.gstRegistrationDate && (
                  <div>
                    <p className="text-sm text-muted-foreground">Registration Date</p>
                    <p className="font-medium">{new Date(vendor.gstRegistrationDate).toLocaleDateString()}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* PAN Details */}
          <Card>
            <CardHeader>
              <CardTitle>PAN Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">PAN Number</p>
                  <p className="font-medium font-mono">{vendor.panNumber}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">PAN Holder Name</p>
                  <p className="font-medium">{vendor.panHolderName}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* MSME Details */}
          <Card>
            <CardHeader>
              <CardTitle>MSME Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Registered as MSME?</p>
                  <Badge
                    variant="outline"
                    className={
                      vendor.isRegisteredMsme
                        ? 'mt-1 text-green-700 border-green-300 bg-green-50'
                        : 'mt-1'
                    }
                  >
                    {vendor.isRegisteredMsme ? 'Yes' : 'No'}
                  </Badge>
                </div>
                {vendor.isRegisteredMsme && (
                  <>
                    <div>
                      <p className="text-sm text-muted-foreground">MSME Registration Number</p>
                      <p className="font-medium font-mono">{vendor.msmeNumber || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">MSME Type</p>
                      <p className="font-medium">
                        {vendor.msmeType
                          ? vendor.msmeType.charAt(0) + vendor.msmeType.slice(1).toLowerCase()
                          : 'N/A'}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {vendor.contacts.map((contact) => (
                  <div key={contact.id} className="p-3 border rounded">
                    <div className="flex items-center gap-2 mb-2">
                      <p className="font-medium">{contact.contactName}</p>
                      {contact.isPrimary && (
                        <Badge variant="outline" className="text-xs">Primary</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Email:</span> {contact.email}
                      </div>
                      <div>
                        <span className="text-muted-foreground">Phone:</span> {contact.phoneNumber}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Bank Account Details */}
          <Card>
            <CardHeader>
              <CardTitle>Bank Account Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {vendor.bankAccounts.map((account) => (
                  <div key={account.id} className="p-3 border rounded">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Bank Name:</span>
                        <p className="font-medium">{account.bankName}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Account Type:</span>
                        <p className="font-medium">{account.accountType}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Account Number:</span>
                        <p className="font-medium font-mono">{account.accountNumber}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">IFSC Code:</span>
                        <p className="font-medium font-mono">{account.ifscCode}</p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Account Holder:</span>
                        <p className="font-medium">{account.accountHolderName}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Business Address */}
          {vendor.profile && (
            <Card>
              <CardHeader>
                <CardTitle>Business Address</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {vendor.profile.businessAddress && (
                    <div className="col-span-2">
                      <p className="text-sm text-muted-foreground">Address</p>
                      <p className="font-medium">{vendor.profile.businessAddress}</p>
                    </div>
                  )}
                  {vendor.profile.businessCity && (
                    <div>
                      <p className="text-sm text-muted-foreground">City</p>
                      <p className="font-medium">{vendor.profile.businessCity}</p>
                    </div>
                  )}
                  {vendor.profile.businessState && (
                    <div>
                      <p className="text-sm text-muted-foreground">State</p>
                      <p className="font-medium">{vendor.profile.businessState}</p>
                    </div>
                  )}
                  {vendor.profile.businessPostalCode && (
                    <div>
                      <p className="text-sm text-muted-foreground">Postal Code</p>
                      <p className="font-medium">{vendor.profile.businessPostalCode}</p>
                    </div>
                  )}
                  {vendor.profile.companyEmail && (
                    <div>
                      <p className="text-sm text-muted-foreground">Company Email</p>
                      <p className="font-medium">{vendor.profile.companyEmail}</p>
                    </div>
                  )}
                  {vendor.profile.companyPhone && (
                    <div>
                      <p className="text-sm text-muted-foreground">Company Phone</p>
                      <p className="font-medium">{vendor.profile.companyPhone}</p>
                    </div>
                  )}
                  {vendor.profile.paymentFrequency && (
                    <div>
                      <p className="text-sm text-muted-foreground">Payment Frequency</p>
                      <p className="font-medium">{vendor.profile.paymentFrequency}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Action Panel */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Review Actions</CardTitle>
              <CardDescription>Review the vendor information and take action</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form action={submitForApproval.bind(null, vendorId)}>
                <Button type="submit" className="w-full" size="lg">
                  <Send className="mr-2 h-4 w-4" />
                  Submit for Approval
                </Button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or</span>
                </div>
              </div>

              <form action={requestChanges.bind(null, vendorId)} className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="comments">Request Changes</Label>
                  <Textarea
                    id="comments"
                    name="comments"
                    placeholder="Describe what changes are needed..."
                    required
                    rows={4}
                  />
                </div>
                <Button type="submit" variant="outline" className="w-full">
                  <XCircle className="mr-2 h-4 w-4" />
                  Request Changes
                </Button>
              </form>
            </CardContent>
          </Card>

          {invitation && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Invitation Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Email</p>
                  <p className="font-medium">{invitation.email}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Submitted At</p>
                  <p className="font-medium">
                    {invitation.submittedAt ? new Date(invitation.submittedAt).toLocaleString() : 'N/A'}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
