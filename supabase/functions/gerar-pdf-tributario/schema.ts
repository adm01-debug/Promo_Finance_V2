import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresaId: z.string().uuid(),
  anoReferencia: z.number().int().min(2020).max(2100),
  mesReferencia: z.number().int().min(1).max(12),
  // Repassados ao decidir-regime; opcionais para o front que ainda não os envia.
  regimeAtual: z.enum(['simples_nacional', 'lucro_presumido', 'lucro_real']).optional().nullable(),
  parametrosOverride: z.record(z.any()).optional().nullable(),
});
