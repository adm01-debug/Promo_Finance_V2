import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  action: z.string().min(1),
  params: z.record(z.unknown()).optional(),
});
