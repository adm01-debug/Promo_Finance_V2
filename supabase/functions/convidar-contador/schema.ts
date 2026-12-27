import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresa_id: z.string().uuid(),
  email: z.string().trim().email().max(255),
  nome: z.string().trim().max(120).optional(),
  origin: z.string().url().optional(),
});
