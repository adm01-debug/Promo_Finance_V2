import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    empresa_id: z.string().uuid().optional(),
    // Enviados pelo sefaz-dfe-dispatcher: restringe ao certificado do cursor elegível.
    cnpj: z.string().optional(),
    ambiente: z.enum(['producao', 'homologacao']).optional(),
  })
  .strict();
