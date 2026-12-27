import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    ids: z.array(z.string().uuid()).optional(),
    source: z.string().trim().min(1).optional(),
    status: z.string().trim().min(1).optional(),
    limit: z.number().int().min(1).max(500).optional(),
  })
  .strict();
