import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    empresaId: z.string().uuid(),
    anoReferencia: z.number().int().optional().nullable(),
    mesReferencia: z.number().int().min(1).max(12).optional().nullable(),
    parametrosOverride: z.record(z.any()).optional().nullable(),
    regimeAtual: z
      .enum(['simples_nacional', 'lucro_presumido', 'lucro_real'])
      .optional()
      .nullable(),
    persist: z.boolean().optional(),
  })
  .passthrough();
