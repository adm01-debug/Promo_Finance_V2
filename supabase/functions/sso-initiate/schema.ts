import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    provider_id: z.string().uuid(),
    redirect_to: z.string().url().optional().nullable(),
  })
  .passthrough();
