import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  dados: z.unknown(),
  contexto: z.string().max(500).optional(),
});
