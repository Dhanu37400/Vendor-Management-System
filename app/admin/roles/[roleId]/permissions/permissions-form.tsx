'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { updateRolePermissions } from './actions'
import { useRouter } from 'next/navigation'

interface Permission {
  id: string
  name: string
  module: string
  action: string
  description: string | null
}

interface PermissionsFormProps {
  roleId: string
  permissionsByModule: Record<string, Permission[]>
  currentPermissionIds: string[]
}

export function PermissionsForm({
  roleId,
  permissionsByModule,
  currentPermissionIds,
}: PermissionsFormProps) {
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(
    new Set(currentPermissionIds)
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()
  
  const handleToggle = (permissionId: string) => {
    const newSelected = new Set(selectedPermissions)
    if (newSelected.has(permissionId)) {
      newSelected.delete(permissionId)
    } else {
      newSelected.add(permissionId)
    }
    setSelectedPermissions(newSelected)
  }
  
  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      await updateRolePermissions(roleId, Array.from(selectedPermissions))
      router.refresh()
      alert('Permissions updated successfully')
    } catch {
      alert('Failed to update permissions')
    } finally {
      setIsSubmitting(false)
    }
  }
  
  return (
    <div className="space-y-6">
      {Object.entries(permissionsByModule).map(([module, permissions]) => (
        <div key={module} className="space-y-3">
          <h3 className="text-lg font-semibold capitalize">{module}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {permissions.map((permission) => (
              <div key={permission.id} className="flex items-start space-x-3">
                <input
                  type="checkbox"
                  id={permission.id}
                  checked={selectedPermissions.has(permission.id)}
                  onChange={() => handleToggle(permission.id)}
                  className="mt-1 h-4 w-4 rounded border-gray-300"
                />
                <div className="flex-1">
                  <Label htmlFor={permission.id} className="cursor-pointer">
                    <div className="font-medium">{permission.action}</div>
                    {permission.description && (
                      <div className="text-sm text-muted-foreground">
                        {permission.description}
                      </div>
                    )}
                  </Label>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      
      <div className="flex justify-end space-x-4 pt-4 border-t">
        <Button
          variant="outline"
          onClick={() => router.back()}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  )
}
