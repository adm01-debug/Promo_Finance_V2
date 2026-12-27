import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    janelaHoras: z.union([z.number(), z.string().trim().min(1)]).optional(),
    minIntervaloHoras: z.union([z.number(), z.string().trim().min(1)]).optional(),
  })
  .strict();
