import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    full_name: z.string().optional(),
    avatar_url: z.string().url().nullable().optional(),
    telefone: z.string().nullable().optional(),
  })
  .passthrough();
