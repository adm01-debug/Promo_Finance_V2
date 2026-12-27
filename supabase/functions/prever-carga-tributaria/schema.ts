import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresa_id: z.string().uuid(),
  meses_historico: z.number().int().min(3).max(24).default(12),
});
