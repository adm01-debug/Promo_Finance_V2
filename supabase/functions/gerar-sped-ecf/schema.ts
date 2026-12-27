import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresa_id: z.string().uuid(),
  ano_calendario: z.number().int().min(2000).max(2100),
  mode: z.enum(['validate', 'generate']).optional(),
});
