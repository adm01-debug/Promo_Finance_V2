import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    windowMinutes: z.union([z.number(), z.string().trim().min(1)]).optional(),
    threshold: z.union([z.number(), z.string().trim().min(1)]).optional(),
    cooldownMinutes: z.union([z.number(), z.string().trim().min(1)]).optional(),
    limit: z.union([z.number(), z.string().trim().min(1)]).optional(),
  })
  .strict();
