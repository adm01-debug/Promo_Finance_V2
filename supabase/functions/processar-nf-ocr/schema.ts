import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    arquivo_url: z.string().optional(),
    arquivo_base64: z.string().optional(),
    arquivo_tipo: z.string().optional(),
    arquivo_nome: z.string().optional(),
    empresa_id: z.string().uuid(),
  })
  .refine((d) => !!(d.arquivo_base64 || d.arquivo_url), {
    message: 'arquivo_base64 ou arquivo_url é obrigatório',
  });
