import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresa_id: z.string().uuid(),
  ano: z.number().int().min(2020).max(2100),
});
