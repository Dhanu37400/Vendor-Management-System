'use client'

import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertCircle } from 'lucide-react'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'

interface Step5Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
}

export function Step5AgreementDetails({ data, onUpdate, error }: Step5Props) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Agreement Details</h3>
        <p className="text-sm text-muted-foreground">
          Business address and company contact information
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="space-y-4">
        <h4 className="font-medium">Business Address</h4>
        {data.gstVerified && (
          <p className="text-xs text-muted-foreground">Pre-filled from GST details</p>
        )}
        <div className="space-y-2">
          <Label htmlFor="businessAddress">Street Address</Label>
          <Input
            id="businessAddress"
            value={data.businessAddress || ''}
            onChange={(e) => onUpdate({ businessAddress: e.target.value })}
            placeholder="Enter street address"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="businessCity">City</Label>
            <Input
              id="businessCity"
              value={data.businessCity || ''}
              onChange={(e) => onUpdate({ businessCity: e.target.value })}
              placeholder="City"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="businessState">State</Label>
            <Input
              id="businessState"
              value={data.businessState || ''}
              onChange={(e) => onUpdate({ businessState: e.target.value })}
              placeholder="State"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="businessPostalCode">Postal Code</Label>
            <Input
              id="businessPostalCode"
              value={data.businessPostalCode || ''}
              onChange={(e) => onUpdate({ businessPostalCode: e.target.value })}
              placeholder="Postal code"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="font-medium">Company Contact</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="companyEmail">Company Email</Label>
            <Input
              id="companyEmail"
              type="email"
              value={data.companyEmail || ''}
              onChange={(e) => onUpdate({ companyEmail: e.target.value })}
              placeholder="company@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyPhone">Company Phone</Label>
            <Input
              id="companyPhone"
              value={data.companyPhone || ''}
              onChange={(e) => onUpdate({ companyPhone: e.target.value })}
              placeholder="+91 1234567890"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
