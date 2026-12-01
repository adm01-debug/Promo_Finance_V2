import { z } from '../_shared/zod.ts';

/**
 * E-162: alerta de performance (envelope `{alert}` ou o alerta direto).
 */
export const alertShape = z
  .object({
    id: z.string().optional(),
    source: z.string().optional(),
    alert_key: z.string().optional(),
    severity: z.string(),
    reason: z.string().nullable().optional(),
    current_value: z.number().nullable().optional(),
    baseline_value: z.number().nullable().optional(),
    ratio: z.number().nullable().optional(),
    sample_count: z.number().nullable().optional(),
    query_snippet: z.string().nullable().optional(),
    created_at: z.string().optional(),
  })
  .passthrough();

export const schema = z.union([z.object({ alert: alertShape }).passthrough(), alertShape]);

/** Contrato da função (E-162). */
export const RequestSchema = schema;
