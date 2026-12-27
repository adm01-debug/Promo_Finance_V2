import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  data: z.string().trim().optional(),
  forcar: z.string().optional(),
});
