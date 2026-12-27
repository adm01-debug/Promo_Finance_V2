import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    incluirMetas: z.boolean().optional(),
    userId: z.string().uuid().nullable().optional(),
  })
  .partial();
