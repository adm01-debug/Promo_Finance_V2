import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  data: z.string().trim().optional(),
  escopo: z.enum(['uf', 'municipio', 'todos']).optional(),
  limite: z.coerce.number().int().positive().max(200).optional(),
});
