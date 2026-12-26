import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresa_id: z.string().uuid(),
  periodo: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});
