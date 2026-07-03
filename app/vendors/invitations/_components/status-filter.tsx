'use client'

import { useRouter } from 'next/navigation'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { VENDOR_INVITATION_STATUS, type VendorInvitationStatus } from '@/lib/vendor/vendor-invitation-status'

const ALL = 'all'

const OPTIONS: { label: string; value: VendorInvitationStatus | typeof ALL }[] = [
  { label: 'All statuses', value: ALL },
  { label: 'Pending', value: VENDOR_INVITATION_STATUS.PENDING },
  { label: 'Completed', value: VENDOR_INVITATION_STATUS.COMPLETED },
]

export function StatusFilter({ value }: { value?: VendorInvitationStatus }) {
  const router = useRouter()

  const handleChange = (next: string) => {
    const query = new URLSearchParams()
    if (next !== ALL) query.set('status', next)
    const qs = query.toString()
    router.push(qs ? `?${qs}` : '?')
  }

  return (
    <Select value={value ?? ALL} onValueChange={handleChange}>
      <SelectTrigger className="w-[180px]">
        <SelectValue placeholder="All statuses" />
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
