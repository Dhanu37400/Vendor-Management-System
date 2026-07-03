import { describe, it, expect } from 'vitest'
import { MODULES, ACTIONS, PERMISSIONS } from '@/lib/auth/permissions'

describe('queries permissions', () => {
  it('exposes the queries module key', () => {
    expect(MODULES.QUERIES).toBe('queries')
  })

  it('exposes the new actions', () => {
    expect(ACTIONS.REPLY).toBe('reply')
    expect(ACTIONS.CLOSE).toBe('close')
    expect(ACTIONS.REOPEN).toBe('reopen')
  })

  it('exposes the five permission constants in module:action form', () => {
    expect(PERMISSIONS.QUERIES_CREATE).toBe('queries:create')
    expect(PERMISSIONS.QUERIES_READ).toBe('queries:read')
    expect(PERMISSIONS.QUERIES_REPLY).toBe('queries:reply')
    expect(PERMISSIONS.QUERIES_CLOSE).toBe('queries:close')
    expect(PERMISSIONS.QUERIES_REOPEN).toBe('queries:reopen')
  })
})
