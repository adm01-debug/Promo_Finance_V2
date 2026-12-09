/** Contrato do corpo de `mfa-sessoes` (E-162: schema fora do index.ts). */
import { z } from '../_shared/zod.ts';

export const RequestSchema = z.object({
  acao: z.literal('registrar'),
  factor_id: z.string().uuid(),
});
