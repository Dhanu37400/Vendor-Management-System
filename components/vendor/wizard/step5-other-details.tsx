'use client'

import { useEffect, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { AlertCircle, Loader2 } from 'lucide-react'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import { BrokerCombobox } from './broker-combobox'
import { EmployeeCombobox } from './employee-combobox'

interface KotakCompany { id: string; companyId: number; name: string }

interface Step5Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
}

export function Step5OtherDetails({ data, onUpdate, error }: Step5Props) {
  const [kotakCompanies, setKotakCompanies] = useState<KotakCompany[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string>('')

  useEffect(() => {
    async function loadMasterData() {
      try {
        const kgcRes = await fetch('/api/master-data/kotak-group-companies')
        if (!kgcRes.ok) {
          throw new Error('Failed to load lookup data')
        }
        setKotakCompanies(await kgcRes.json())
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : 'Failed to load lookup data')
      } finally {
        setLoading(false)
      }
    }
    loadMasterData()
  }, [])

  const setYesNoWithClear = <K extends string>(
    parentKey: K,
    value: boolean,
    clearKeys: string[] = []
  ) => {
    const update: Record<string, unknown> = { [parentKey]: value }
    if (!value) for (const k of clearKeys) update[k] = undefined
    onUpdate(update as Partial<VendorCreationWizardData>)
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Other Details</h3>
        <p className="text-sm text-muted-foreground">
          Vendor classification, related parties, and selection rationale
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {loadError && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {loadError}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading lookup data…
        </div>
      )}

      {/* 1. Payment Frequency */}
      <div className="space-y-2">
        <Label htmlFor="paymentFrequency">Payment Frequency *</Label>
        <Select
          value={data.paymentFrequency || ''}
          onValueChange={(v) => onUpdate({ paymentFrequency: v as 'One-time' | 'Recurring' | 'Project-based' })}
        >
          <SelectTrigger id="paymentFrequency">
            <SelectValue placeholder="Select payment frequency" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="One-time">One-time</SelectItem>
            <SelectItem value="Recurring">Recurring</SelectItem>
            <SelectItem value="Project-based">Project-based</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 2. Existing Kotak Group Vendor */}
      <div className="space-y-2">
        <Label>Existing vendor at Kotak group company *</Label>
        <RadioGroup
          value={data.isExistingKotakVendor === undefined ? '' : data.isExistingKotakVendor ? 'yes' : 'no'}
          onValueChange={(v) => setYesNoWithClear('isExistingKotakVendor', v === 'yes', ['kotakGroupCompanyId'])}
          className="flex gap-6"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="kotakVendor-yes" />
            <Label htmlFor="kotakVendor-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="kotakVendor-no" />
            <Label htmlFor="kotakVendor-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        {data.isExistingKotakVendor && (
          <div className="space-y-2 pt-2 pl-4 border-l-2 border-muted">
            <Label htmlFor="kotakGroupCompanyId">Kotak Group Company *</Label>
            <Select
              value={data.kotakGroupCompanyId || ''}
              onValueChange={(v) => onUpdate({ kotakGroupCompanyId: v })}
            >
              <SelectTrigger id="kotakGroupCompanyId">
                <SelectValue placeholder="Select company" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {kotakCompanies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* 3. Related to Broker */}
      <div className="space-y-2">
        <Label>Related to broker *</Label>
        <RadioGroup
          value={data.isRelatedToBroker === undefined ? '' : data.isRelatedToBroker ? 'yes' : 'no'}
          onValueChange={(v) => setYesNoWithClear('isRelatedToBroker', v === 'yes', ['brokerId', 'brokerName'])}
          className="flex gap-6"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="broker-yes" />
            <Label htmlFor="broker-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="broker-no" />
            <Label htmlFor="broker-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        {data.isRelatedToBroker && (
          <div className="space-y-2 pt-2 pl-4 border-l-2 border-muted">
            <Label htmlFor="brokerId">Broker *</Label>
            <BrokerCombobox
              id="brokerId"
              value={data.brokerId}
              valueLabel={data.brokerName}
              onChange={(brokerId, brokerName) => onUpdate({ brokerId, brokerName })}
            />
          </div>
        )}
      </div>

      {/* 4. Related to Employee */}
      <div className="space-y-2">
        <Label>Related to employee *</Label>
        <RadioGroup
          value={data.isRelatedToEmployee === undefined ? '' : data.isRelatedToEmployee ? 'yes' : 'no'}
          onValueChange={(v) => setYesNoWithClear('isRelatedToEmployee', v === 'yes', ['relatedEmployeeId', 'relatedEmployeeName'])}
          className="flex gap-6"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="relEmp-yes" />
            <Label htmlFor="relEmp-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="relEmp-no" />
            <Label htmlFor="relEmp-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        {data.isRelatedToEmployee && (
          <div className="space-y-2 pt-2 pl-4 border-l-2 border-muted">
            <Label htmlFor="relatedEmployeeId">Employee *</Label>
            <EmployeeCombobox
              id="relatedEmployeeId"
              value={data.relatedEmployeeId}
              valueLabel={data.relatedEmployeeName}
              onChange={(employeeId, name) =>
                onUpdate({ relatedEmployeeId: employeeId, relatedEmployeeName: name })
              }
            />
          </div>
        )}
      </div>

      {/* 5. Background Checks Performed (remarks ALWAYS required) */}
      <div className="space-y-2">
        <Label>Background checks performed *</Label>
        <RadioGroup
          value={data.backgroundChecksPerformed === undefined ? '' : data.backgroundChecksPerformed ? 'yes' : 'no'}
          onValueChange={(v) => onUpdate({ backgroundChecksPerformed: v === 'yes' })}
          className="flex gap-6"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="bgCheck-yes" />
            <Label htmlFor="bgCheck-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="bgCheck-no" />
            <Label htmlFor="bgCheck-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        <Label htmlFor="backgroundChecksRemarks" className="pt-2">Remarks *</Label>
        <Textarea
          id="backgroundChecksRemarks"
          value={data.backgroundChecksRemarks || ''}
          onChange={(e) => onUpdate({ backgroundChecksRemarks: e.target.value })}
          placeholder="Enter background-check details (required regardless of Yes/No)"
          rows={3}
        />
      </div>

      {/* 6. Vendor Referred By */}
      <div className="space-y-2">
        <Label>Vendor referred by *</Label>
        <RadioGroup
          value={data.isVendorReferred === undefined ? '' : data.isVendorReferred ? 'yes' : 'no'}
          onValueChange={(v) => setYesNoWithClear('isVendorReferred', v === 'yes', ['referredByEmployeeId', 'referredByEmployeeName'])}
          className="flex gap-6"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="referred-yes" />
            <Label htmlFor="referred-yes" className="font-normal cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="referred-no" />
            <Label htmlFor="referred-no" className="font-normal cursor-pointer">No</Label>
          </div>
        </RadioGroup>
        {data.isVendorReferred && (
          <div className="space-y-2 pt-2 pl-4 border-l-2 border-muted">
            <Label htmlFor="referredByEmployeeId">Referring Employee *</Label>
            <EmployeeCombobox
              id="referredByEmployeeId"
              value={data.referredByEmployeeId}
              valueLabel={data.referredByEmployeeName}
              onChange={(employeeId, name) =>
                onUpdate({ referredByEmployeeId: employeeId, referredByEmployeeName: name })
              }
            />
          </div>
        )}
      </div>

      {/* 7. Reason for Vendor Selection */}
      <div className="space-y-2">
        <Label htmlFor="reasonForVendorSelection">Reason for vendor selection *</Label>
        <Textarea
          id="reasonForVendorSelection"
          value={data.reasonForVendorSelection || ''}
          onChange={(e) => onUpdate({ reasonForVendorSelection: e.target.value })}
          placeholder="Why was this vendor chosen? (will appear in approval audit log)"
          rows={3}
        />
      </div>
    </div>
  )
}
