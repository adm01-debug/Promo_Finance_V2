import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  run_id: z.string().uuid(),
  target_function: z.string().min(1),
  scenarios_count: z.number().int().positive().max(1000).optional(),
  mode: z.string().optional(),
});
