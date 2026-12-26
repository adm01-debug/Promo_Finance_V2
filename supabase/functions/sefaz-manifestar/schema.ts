import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  chave_acesso: z.string().length(44),
  tipo: z.enum(['210200', '210210', '210220', '210240']),
  justificativa: z.string().optional(),
});
