import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    bling_nfe_id: z.number().int().positive(),
    empresa_id: z.string().uuid().optional().nullable(),
  })
  .strict();
