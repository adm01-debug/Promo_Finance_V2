import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{64}$/, 'Token inválido'),
});
