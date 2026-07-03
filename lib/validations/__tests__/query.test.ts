import { describe, it, expect } from 'vitest'
import {
  createQuerySchema,
  replyQuerySchema,
  closeQuerySchema,
  reopenQuerySchema,
} from '@/lib/validations/query'

describe('createQuerySchema', () => {
  const valid = {
    vendorId: 'cl000000000000000000vend',
    subject: 'Bank account name mismatch',
    category: 'BANK' as const,
    body: 'The account holder name does not match the GST legal name.',
    priority: 'NORMAL' as const,
  }

  it('accepts a valid input', () => {
    const r = createQuerySchema.safeParse(valid)
    expect(r.success).toBe(true)
  })

  it('rejects subject < 3 chars', () => {
    const r = createQuerySchema.safeParse({ ...valid, subject: 'ab' })
    expect(r.success).toBe(false)
  })

  it('rejects body < 10 chars', () => {
    const r = createQuerySchema.safeParse({ ...valid, body: 'too short' })
    expect(r.success).toBe(false)
  })

  it('rejects unknown category', () => {
    const r = createQuerySchema.safeParse({ ...valid, category: 'UNKNOWN' })
    expect(r.success).toBe(false)
  })

  it('defaults priority to NORMAL when omitted', () => {
    const { priority: _omit, ...rest } = valid
    void _omit
    const r = createQuerySchema.safeParse(rest)
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.priority).toBe('NORMAL')
  })

  it('treats empty fieldRef string as valid', () => {
    const r = createQuerySchema.safeParse({ ...valid, fieldRef: '' })
    expect(r.success).toBe(true)
  })
})

describe('replyQuerySchema', () => {
  it('rejects empty body', () => {
    const r = replyQuerySchema.safeParse({ queryId: 'qid', body: '' })
    expect(r.success).toBe(false)
  })

  it('accepts a non-empty body', () => {
    const r = replyQuerySchema.safeParse({ queryId: 'qid', body: 'ok' })
    expect(r.success).toBe(true)
  })
})

describe('closeQuerySchema', () => {
  it('requires queryId', () => {
    const r = closeQuerySchema.safeParse({})
    expect(r.success).toBe(false)
  })
})

describe('reopenQuerySchema', () => {
  it('rejects body < 10 chars', () => {
    const r = reopenQuerySchema.safeParse({ queryId: 'qid', body: 'short' })
    expect(r.success).toBe(false)
  })

  it('accepts >= 10 chars', () => {
    const r = reopenQuerySchema.safeParse({
      queryId: 'qid',
      body: 'Need bank statement',
    })
    expect(r.success).toBe(true)
  })
})
