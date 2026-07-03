'use client'

import { useState, useEffect, useRef } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { X, AlertCircle, CheckCircle2, AlertTriangle, XCircle, Loader2 } from 'lucide-react'
import type { VendorCreationWizardData } from '@/lib/validations/vendor-creation-wizard'
import type { BankVerificationStatus } from '@/lib/integrations/razorpay/razorpay-verification'

interface Step4Props {
  data: Partial<VendorCreationWizardData>
  onUpdate: (data: Partial<VendorCreationWizardData>) => void
  error?: string
  verifyEndpoint?: string
  statusEndpoint?: string
  readOnly?: boolean
}

interface State {
  id: string
  name: string
  code: string
}

interface Bank {
  id: string
  name: string
  code: string
}

interface BankAccountRow {
  bankMasterId: string
  bankName: string
  accountNumber: string
  ifscCode: string
  accountHolderName: string
  accountType: 'Current' | 'Savings'
  address: string
  stateId: string
  city: string
  pinCode: string
  crn: string
  verificationStatus?: BankVerificationStatus
  registeredName?: string | null
  nameMatchScore?: number | null
  verificationFavId?: string
  verificationFaId?: string
  verificationContactId?: string
}

const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/
const POLL_INTERVAL_MS = 5000
const POLL_MAX_ATTEMPTS = 5

interface VerificationPillProps {
  status: BankVerificationStatus | undefined
  registeredName: string | null | undefined
  nameMatchScore: number | null | undefined
}

function VerificationPill({ status, registeredName, nameMatchScore }: VerificationPillProps) {
  if (!status || status === 'NOT_VERIFIED') {
    return (
      <Badge variant="outline" aria-live="polite">
        Not verified
      </Badge>
    )
  }

  if (status === 'PENDING') {
    return (
      <Badge variant="secondary" aria-live="polite">
        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
        Verifying…
      </Badge>
    )
  }

  if (status === 'VERIFIED') {
    return (
      <Badge variant="success" aria-live="polite">
        <CheckCircle2 className="h-3 w-3 mr-1" />
        Verified
      </Badge>
    )
  }

  if (status === 'NAME_MISMATCH') {
    const tooltip = `Bank says holder is "${registeredName ?? 'unknown'}" (match: ${nameMatchScore ?? 0}%)`
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="warning" aria-live="polite">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Name mismatch
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    )
  }

  if (status === 'INVALID') {
    return (
      <Badge variant="default" aria-live="polite">
        <XCircle className="h-3 w-3 mr-1" />
        Invalid account
      </Badge>
    )
  }

  return (
    <Badge variant="default" aria-live="polite">
      <AlertCircle className="h-3 w-3 mr-1" />
      Verification failed
    </Badge>
  )
}

export function Step4BankDetails({ data, onUpdate, error, verifyEndpoint, statusEndpoint, readOnly }: Step4Props) {
  const [bankAccounts, setBankAccounts] = useState<BankAccountRow[]>(
    (data.bankAccounts as BankAccountRow[] | undefined) || [{
      bankMasterId: '',
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      accountHolderName: '',
      accountType: 'Current' as const,
      address: '',
      stateId: '',
      city: '',
      pinCode: '',
      crn: ''
    }]
  )
  const [states, setStates] = useState<State[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [loading, setLoading] = useState(true)
  const pollersRef = useRef<Map<string, ReturnType<typeof setInterval>>>(new Map())

  useEffect(() => {
    const pollers = pollersRef.current
    return () => {
      pollers.forEach(clearInterval)
      pollers.clear()
    }
  }, [])

  useEffect(() => {
    async function fetchMasterData() {
      try {
        const [statesRes, banksRes] = await Promise.all([
          fetch('/api/master-data/states'),
          fetch('/api/master-data/banks')
        ])

        const statesData = await statesRes.json()
        const banksData = await banksRes.json()

        setStates(statesData)
        setBanks(banksData)
      } catch (error) {
        console.error('Failed to fetch master data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchMasterData()
  }, [])

  const persist = (next: BankAccountRow[]) => {
    setBankAccounts(next)
    onUpdate({ bankAccounts: next })
  }

  const addBankAccount = () => {
    persist([...bankAccounts, {
      bankMasterId: '',
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      accountHolderName: '',
      accountType: 'Current' as const,
      address: '',
      stateId: '',
      city: '',
      pinCode: '',
      crn: ''
    }])
  }

  const removeBankAccount = (index: number) => {
    stopPolling(bankAccounts[index]?.verificationFavId)
    persist(bankAccounts.filter((_, i) => i !== index))
  }

  const updateBankAccount = (index: number, field: string, value: string) => {
    const next = [...bankAccounts]
    next[index] = { ...next[index], [field]: value }

    if (field === 'bankMasterId') {
      const selectedBank = banks.find(b => b.id === value)
      if (selectedBank) {
        next[index].bankName = selectedBank.name
      }
    }

    if (field === 'accountNumber' || field === 'ifscCode' || field === 'accountHolderName') {
      stopPolling(bankAccounts[index]?.verificationFavId)
      next[index].verificationStatus = 'NOT_VERIFIED'
      next[index].registeredName = null
      next[index].nameMatchScore = null
      next[index].verificationFavId = undefined
      next[index].verificationFaId = undefined
      next[index].verificationContactId = undefined
    }

    persist(next)
  }

  const setRowVerification = (index: number, patch: Partial<BankAccountRow>) => {
    const next = [...bankAccounts]
    next[index] = { ...next[index], ...patch }
    persist(next)
  }

  const stopPolling = (favId: string | undefined) => {
    if (!favId) return
    const id = pollersRef.current.get(favId)
    if (id) {
      clearInterval(id)
      pollersRef.current.delete(favId)
    }
  }

  const updateRowByFavId = (favId: string, patch: Partial<BankAccountRow>) => {
    setBankAccounts(prev => {
      const next = prev.map(row =>
        row.verificationFavId === favId ? { ...row, ...patch } : row
      )
      onUpdate({ bankAccounts: next })
      return next
    })
  }

  const startPolling = (favId: string) => {
    if (pollersRef.current.has(favId)) return
    let attempts = 0
    const intervalId = setInterval(async () => {
      attempts++
      try {
        const base = statusEndpoint ?? '/api/bank-accounts/verification-status'
        const res = await fetch(`${base}?favId=${encodeURIComponent(favId)}`)
        if (res.ok) {
          const json = await res.json()
          if (json.status && json.status !== 'PENDING') {
            stopPolling(favId)
            updateRowByFavId(favId, {
              verificationStatus: json.status,
              registeredName: json.registeredName ?? null,
              nameMatchScore: json.nameMatchScore ?? null,
            })
            return
          }
        }
      } catch (err) {
        console.error('Verification poll error:', err)
      }

      if (attempts >= POLL_MAX_ATTEMPTS) {
        stopPolling(favId)
        updateRowByFavId(favId, { verificationStatus: 'FAILED' })
      }
    }, POLL_INTERVAL_MS)
    pollersRef.current.set(favId, intervalId)
  }

  const   canVerify = (row: BankAccountRow): boolean => {
    if (!row.accountNumber || row.accountNumber.length < 9) return false
    if (!row.ifscCode || !ifscRegex.test(row.ifscCode)) return false
    if (!row.accountHolderName || row.accountHolderName.trim().length < 2) return false
    return true
  }

  const onVerifyClick = async (index: number) => {
    const row = bankAccounts[index]
    if (!canVerify(row)) return

    setRowVerification(index, { verificationStatus: 'PENDING' })

    try {
      const res = await fetch(verifyEndpoint ?? '/api/bank-accounts/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountNumber: row.accountNumber,
          ifscCode: row.ifscCode.toUpperCase(),
          accountHolderName: row.accountHolderName,
        }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setRowVerification(index, {
          verificationStatus: 'FAILED',
          registeredName: null,
          nameMatchScore: null,
        })
        console.error('Verification request failed:', body)
        return
      }

      const json = await res.json()
      const resolvedStatus: BankVerificationStatus = json.status ?? 'PENDING'
      setRowVerification(index, {
        verificationStatus: resolvedStatus,
        verificationFavId: json.favId,
        verificationFaId: json.faId,
        verificationContactId: json.contactId,
        registeredName: json.registeredName ?? null,
        nameMatchScore: json.nameMatchScore ?? null,
      })

      if (resolvedStatus === 'PENDING' && json.favId) {
        startPolling(json.favId)
      }
    } catch (err) {
      console.error('Verify click error:', err)
      setRowVerification(index, { verificationStatus: 'FAILED' })
    }
  }

  const isKotakBank = (bankName: string) => {
    return bankName.toLowerCase().includes('kotak')
  }

  if (loading) {
    return <div className="text-center py-8">Loading...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Bank Details</h3>
        <p className="text-sm text-muted-foreground">
          Add at least one bank account for payment processing
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <fieldset disabled={readOnly} className="space-y-4 disabled:opacity-90">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">Bank Accounts *</h4>
          {!readOnly && (
            <Button type="button" variant="outline" size="sm" onClick={addBankAccount}>
              + Add Bank Account
            </Button>
          )}
        </div>
        {bankAccounts.map((account, index) => {
          const showRetry = account.verificationStatus === 'FAILED'
            || account.verificationStatus === 'INVALID'
            || account.verificationStatus === 'NAME_MISMATCH'
          const showVerify = !account.verificationStatus
            || account.verificationStatus === 'NOT_VERIFIED'
            || showRetry
          const verifying = account.verificationStatus === 'PENDING'

          return (
            <div key={index} className="p-4 border rounded space-y-4 relative">
              {bankAccounts.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2"
                  onClick={() => removeBankAccount(index)}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Bank Name *</Label>
                  <Select
                    value={account.bankMasterId}
                    onValueChange={(value) => updateBankAccount(index, 'bankMasterId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select bank" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {banks.map((bank) => (
                        <SelectItem key={bank.id} value={bank.id}>
                          {bank.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Account Holder Name *</Label>
                  <Input
                    value={account.accountHolderName}
                    onChange={(e) => updateBankAccount(index, 'accountHolderName', e.target.value)}
                    placeholder="As per bank records"
                    required
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Account Number *</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      className="max-w-sm"
                      value={account.accountNumber}
                      onChange={(e) => updateBankAccount(index, 'accountNumber', e.target.value)}
                      placeholder="Enter account number"
                      required
                    />
                    {showVerify && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onVerifyClick(index)}
                        disabled={!canVerify(account) || verifying}
                      >
                        {showRetry ? 'Retry' : 'Verify Account'}
                      </Button>
                    )}
                    <VerificationPill
                      status={account.verificationStatus}
                      registeredName={account.registeredName}
                      nameMatchScore={account.nameMatchScore}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>IFSC Code *</Label>
                  <Input
                    value={account.ifscCode}
                    onChange={(e) => updateBankAccount(index, 'ifscCode', e.target.value.toUpperCase())}
                    placeholder="e.g., HDFC0001234"
                    maxLength={11}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Account Type *</Label>
                  <Select
                    value={account.accountType}
                    onValueChange={(value) => updateBankAccount(index, 'accountType', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select account type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Savings">Savings</SelectItem>
                      <SelectItem value="Current">Current</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {isKotakBank(account.bankName) && (
                  <div className="space-y-2">
                    <Label>CRN (Customer Reference Number) *</Label>
                    <Input
                      value={account.crn}
                      onChange={(e) => updateBankAccount(index, 'crn', e.target.value)}
                      placeholder="Enter CRN"
                      required
                    />
                  </div>
                )}
                <div className="space-y-2 md:col-span-2">
                  <Label>Address *</Label>
                  <Textarea
                    value={account.address}
                    onChange={(e) => updateBankAccount(index, 'address', e.target.value)}
                    placeholder="Enter bank branch address"
                    rows={2}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>State *</Label>
                  <Select
                    value={account.stateId}
                    onValueChange={(value) => updateBankAccount(index, 'stateId', value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {states.map((state) => (
                        <SelectItem key={state.id} value={state.id}>
                          {state.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>City *</Label>
                  <Input
                    value={account.city}
                    onChange={(e) => updateBankAccount(index, 'city', e.target.value)}
                    placeholder="Enter city"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>PIN Code *</Label>
                  <Input
                    value={account.pinCode}
                    onChange={(e) => updateBankAccount(index, 'pinCode', e.target.value)}
                    placeholder="000000"
                    maxLength={6}
                    required
                  />
                </div>
              </div>
            </div>
          )
        })}
      </fieldset>
    </div>
  )
}
