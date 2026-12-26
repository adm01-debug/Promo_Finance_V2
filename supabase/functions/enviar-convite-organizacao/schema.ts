import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  convite_id: z.string().uuid(),
  origin: z.string().url().max(300).optional(),
});
