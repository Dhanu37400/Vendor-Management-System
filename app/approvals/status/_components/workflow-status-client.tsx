'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { APPROVAL_WORKFLOW_STATUS } from '@/lib/workflow/approval-workflow-status'
import { APPROVAL_STEP_STATUS } from '@/lib/workflow/approval-step-status'

type Workflow = {
  id: string
  entityType: string
  entityId: string
  status: string
  startedAt: Date
  completedAt: Date | null
  currentStepNumber: number
  createdBy: string
  workflowDefinition: { name: string }
  creator: { name: string | null; email: string }
  steps: Array<{
    stepNumber: number
    stepName: string
    status: string
    decidedAt: Date | null
    assignedToRole: { name: string }
    assignedToUser: { name: string | null; email: string } | null
    decider: { name: string | null } | null
  }>
}

type User = {
  id: string
  name: string | null
  email: string
}

export function WorkflowStatusClient({ 
  workflows, 
  users 
}: { 
  workflows: Workflow[]
  users: User[]
}) {
  const [entityFilter, setEntityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [userFilter, setUserFilter] = useState('all')
  
  const filtered = workflows.filter(w => {
    const matchesEntity = entityFilter === 'all' || w.entityType === entityFilter
    const matchesStatus = statusFilter === 'all' || w.status === statusFilter
    const matchesUser = userFilter === 'all' || 
      w.createdBy === userFilter ||
      w.steps.some(s => s.assignedToUser?.email === users.find(u => u.id === userFilter)?.email)
    return matchesEntity && matchesStatus && matchesUser
  })
  
  const statusColors: Record<string, string> = {
    [APPROVAL_WORKFLOW_STATUS.IN_PROGRESS]: 'bg-blue-100 text-blue-800',
    [APPROVAL_WORKFLOW_STATUS.COMPLETED]: 'bg-green-100 text-green-800',
    [APPROVAL_WORKFLOW_STATUS.REJECTED]: 'bg-red-100 text-red-800',
  }

  const stepStatusColors: Record<string, string> = {
    [APPROVAL_STEP_STATUS.PENDING]: 'bg-yellow-100 text-yellow-800',
    [APPROVAL_STEP_STATUS.APPROVED]: 'bg-green-100 text-green-800',
    [APPROVAL_STEP_STATUS.REJECTED]: 'bg-red-100 text-red-800',
  }
  
  return (
    <div className="space-y-4">
      <div className="flex gap-4 items-center flex-wrap">
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Entity Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="VENDOR_REGISTRATION">Vendor</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value={APPROVAL_WORKFLOW_STATUS.IN_PROGRESS}>In Progress</SelectItem>
            <SelectItem value={APPROVAL_WORKFLOW_STATUS.COMPLETED}>Completed</SelectItem>
            <SelectItem value={APPROVAL_WORKFLOW_STATUS.REJECTED}>Rejected</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Assigned To" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {users.map(u => (
              <SelectItem key={u.id} value={u.id}>
                {u.name || u.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        {(entityFilter !== 'all' || statusFilter !== 'all' || userFilter !== 'all') && (
          <Button variant="outline" size="sm" onClick={() => {
            setEntityFilter('all')
            setStatusFilter('all')
            setUserFilter('all')
          }}>
            Clear Filters
          </Button>
        )}
      </div>
      
      <div className="text-sm text-muted-foreground">
        Showing {filtered.length} of {workflows.length} workflows
      </div>
      
      <Card>
        <CardContent className="pt-6">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No workflows match the selected filters
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map(w => (
                <div key={w.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{w.workflowDefinition.name}</h3>
                        <Badge className={statusColors[w.status]}>
                          {w.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Started: {new Date(w.startedAt).toLocaleString()}
                      </p>
                      {w.completedAt && (
                        <p className="text-sm text-muted-foreground">
                          Completed: {new Date(w.completedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                    <Link href={getEntityLink(w.entityType, w.entityId)}>
                      <Button size="sm" variant="outline">View Details</Button>
                    </Link>
                  </div>
                  
                  <div className="space-y-2">
                    {w.steps.map(step => (
                      <div key={step.stepNumber} className="flex items-center gap-3 text-sm">
                        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs">
                          {step.stepNumber}
                        </div>
                        <div className="flex-1">
                          <span className="font-medium">{step.stepName}</span>
                          <span className="text-muted-foreground ml-2">
                            ({step.assignedToRole.name})
                          </span>
                        </div>
                        <Badge variant="outline" className={stepStatusColors[step.status]}>
                          {step.status}
                        </Badge>
                        {step.decider && (
                          <span className="text-muted-foreground text-xs">
                            by {step.decider.name}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function getEntityLink(entityType: string, entityId: string) {
  switch (entityType) {
    case 'VENDOR_REGISTRATION': return `/vendors/${entityId}`
    default: return '#'
  }
}
