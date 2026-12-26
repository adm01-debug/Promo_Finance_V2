import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresaId: z.string().uuid(),
  signedUrl: z.string().url(),
  empresaNome: z.string().min(1),
  periodo: z.string().min(1),
  regimeRecomendado: z.string().min(1),
  economiaAnual: z.number(),
  dealId: z.string().optional(),
});
