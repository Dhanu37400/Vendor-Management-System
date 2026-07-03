import { z } from 'zod'

export const invoiceSubmissionSchema = z.object({
  vendorId: z.string().cuid(),
  invoiceNumber: z.string().min(1, 'Invoice number is required').max(50),
  invoiceDate: z.coerce.date(),
  invoiceAmount: z.coerce.number().positive('Invoice amount must be positive'),
  sgstAmount: z.coerce.number().nonnegative().optional().default(0),
  cgstAmount: z.coerce.number().nonnegative().optional().default(0),
  igstAmount: z.coerce.number().nonnegative().optional().default(0),
  description: z.string().optional()
})

export type InvoiceSubmissionInput = z.infer<typeof invoiceSubmissionSchema>
