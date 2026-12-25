import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  record: z.object({
    id: z.union([z.string(), z.number()]),
    mensagem: z.string().min(1).max(4096),
  }),
});
