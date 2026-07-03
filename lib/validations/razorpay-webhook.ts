import { z } from 'zod'

export const validationWebhookSchema = z.object({
  event: z.enum(['fund_account.validation.completed', 'fund_account.validation.failed']),
  payload: z.object({
    'fund_account.validation': z.object({
      entity: z.object({
        id: z.string(),
        status: z.enum(['completed', 'failed']),
        utr: z.string().nullable(),
        reference_id: z.string().nullable(),
        validation_results: z.object({
          account_status: z.string().nullable(),
          registered_name: z.string().nullable(),
          name_match_score: z.number().nullable(),
          details: z.string().nullable(),
        }),
        status_details: z.object({
          description: z.string().nullable(),
          source: z.string().nullable(),
          reason: z.string().nullable(),
        }).nullish(),
      }),
    }),
  }),
})

export type ValidationWebhookPayload = z.infer<typeof validationWebhookSchema>
