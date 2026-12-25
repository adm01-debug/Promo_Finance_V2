import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    event_type: z.string().min(1),
    risk_score: z.number().optional(),
    entity_id: z.string().optional(),
    payload: z.record(z.any()),
  })
  .passthrough();
