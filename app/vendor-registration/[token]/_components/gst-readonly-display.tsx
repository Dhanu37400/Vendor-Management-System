'use client'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle2, Lock } from 'lucide-react'

interface GSTReadOnlyDisplayProps {
  gstNumber: string
  gstLegalName: string
  gstTradeName?: string
  gstStatus: string
  gstRegistrationDate: string
  gstBusinessType: string
  gstAddress: string
  gstCity: string
  gstState: string
  gstPincode: string
  verifiedBy?: string
  verifiedAt?: Date
}

export function GSTReadOnlyDisplay({
  gstNumber,
  gstLegalName,
  gstTradeName,
  gstStatus,
  gstRegistrationDate,
  gstBusinessType,
  gstAddress,
  gstCity,
  gstState,
  gstPincode,
  verifiedBy,
  verifiedAt
}: GSTReadOnlyDisplayProps) {
  return (
    <div className="space-y-4">
      <Card className="border-green-200 bg-green-50">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <div>
              <h4 className="font-semibold text-green-900">GST Details Verified</h4>
              {verifiedAt && (
                <p className="text-sm text-green-700">
                  Verified on {new Date(verifiedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-1">
                GST Number <Lock className="h-3 w-3" />
              </label>
              <div className="p-2 bg-white border rounded font-mono text-sm">
                {gstNumber}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-1">
                Legal Name <Lock className="h-3 w-3" />
              </label>
              <div className="p-2 bg-white border rounded text-sm">
                {gstLegalName}
              </div>
            </div>

            {gstTradeName && (
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground flex items-center gap-1">
                  Trade Name <Lock className="h-3 w-3" />
                </label>
                <div className="p-2 bg-white border rounded text-sm">
                  {gstTradeName}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-1">
                Status <Lock className="h-3 w-3" />
              </label>
              <div className="p-2 bg-white border rounded text-sm">
                <Badge className="bg-green-100 text-green-800">
                  {gstStatus}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-1">
                Registration Date <Lock className="h-3 w-3" />
              </label>
              <div className="p-2 bg-white border rounded text-sm">
                {new Date(gstRegistrationDate).toLocaleDateString()}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-muted-foreground flex items-center gap-1">
                Business Type <Lock className="h-3 w-3" />
              </label>
              <div className="p-2 bg-white border rounded text-sm">
                {gstBusinessType}
              </div>
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="text-sm text-muted-foreground flex items-center gap-1">
                Registered Address <Lock className="h-3 w-3" />
              </label>
              <div className="p-2 bg-white border rounded text-sm">
                {gstAddress}, {gstCity}, {gstState} - {gstPincode}
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded text-sm text-blue-900">
            <strong>Note:</strong> GST details are pre-verified and cannot be modified. 
            Contact support if you need to make changes.
          </div>

          {/* Hidden fields for form submission */}
          <input type="hidden" name="gstNumber" value={gstNumber} />
          <input type="hidden" name="gstLegalName" value={gstLegalName} />
          <input type="hidden" name="gstTradeName" value={gstTradeName || ''} />
          <input type="hidden" name="gstStatus" value={gstStatus} />
          <input type="hidden" name="gstRegistrationDate" value={gstRegistrationDate} />
          <input type="hidden" name="gstBusinessType" value={gstBusinessType} />
          <input type="hidden" name="gstAddress" value={gstAddress} />
          <input type="hidden" name="gstCity" value={gstCity} />
          <input type="hidden" name="gstState" value={gstState} />
          <input type="hidden" name="gstPincode" value={gstPincode} />
          <input type="hidden" name="gstVerified" value="true" />
        </CardContent>
      </Card>
    </div>
  )
}
