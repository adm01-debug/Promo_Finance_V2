import { z } from '../_shared/zod.ts';

/**
 * E-162: corpo do worker de retry (`limit` opcional, 1..200).
 */
export const RetryBodySchema = z
  .object({ limit: z.number().int().min(1).max(200).optional() })
  .strict();

/** Contrato da função (E-162). */
export const RequestSchema = RetryBodySchema;
