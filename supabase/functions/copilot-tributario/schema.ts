import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string().max(20000),
      })
    )
    .min(1)
    .max(50),
  empresa_id: z.string().uuid().optional(),
});
