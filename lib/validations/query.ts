import { z } from 'zod'

export const QUERY_CATEGORIES = ['TAX', 'BANK', 'DOCUMENT', 'PAYGROUP', 'OTHER'] as const
export const QUERY_PRIORITIES = ['LOW', 'NORMAL', 'HIGH'] as const
export const QUERY_STATUSES = ['OPEN', 'RESPONDED', 'CLOSED'] as const
export const QUERY_MESSAGE_TYPES = ['INITIAL', 'REPLY', 'REOPEN'] as const

export type QueryCategory = (typeof QUERY_CATEGORIES)[number]
export type QueryPriority = (typeof QUERY_PRIORITIES)[number]
export type QueryStatus = (typeof QUERY_STATUSES)[number]
export type QueryMessageType = (typeof QUERY_MESSAGE_TYPES)[number]

export const createQuerySchema = z.object({
  vendorId: z.string().min(1, 'vendorId is required'),
  subject: z.string().min(3, 'Subject must be at least 3 characters').max(160),
  category: z.enum(QUERY_CATEGORIES),
  fieldRef: z.string().max(120).optional().or(z.literal('')),
  body: z.string().min(10, 'Please describe the clarification (min 10 chars)').max(4000),
  priority: z.enum(QUERY_PRIORITIES).default('NORMAL'),
})

export const replyQuerySchema = z.object({
  queryId: z.string().min(1, 'queryId is required'),
  body: z.string().min(1, 'Reply cannot be empty').max(4000),
})

export const closeQuerySchema = z.object({
  queryId: z.string().min(1, 'queryId is required'),
})

export const reopenQuerySchema = z.object({
  queryId: z.string().min(1, 'queryId is required'),
  body: z.string().min(10, 'Explain what additional information is needed').max(4000),
})

export type CreateQueryInput = z.infer<typeof createQuerySchema>
export type ReplyQueryInput = z.infer<typeof replyQuerySchema>
export type CloseQueryInput = z.infer<typeof closeQuerySchema>
export type ReopenQueryInput = z.infer<typeof reopenQuerySchema>
