import { z } from '../_shared/zod.ts';

/**
 * E-162: corpo do worker de retry (`limit` opcional, 1..200).
 * `trigger` opcional identifica o chamador: o webhook-replay envia
 * `{ trigger: 'replay', limit }` (webhook-replay/index.ts) e jobs antigos do
 * pg_cron mandavam `trigger: 'cron'`. Outras chaves continuam recusadas.
 */
export const RetryBodySchema = z
  .object({
    trigger: z.enum(['cron', 'replay']).optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .strict();

/** Contrato da função (E-162). */
export const RequestSchema = RetryBodySchema;
