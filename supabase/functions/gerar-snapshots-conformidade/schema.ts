import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  /** Competências AAAA-MM a recalcular. Se ausente, usa as últimas `meses`. */
  competencias: z
    .array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/))
    .max(24)
    .optional(),
  /** Quantidade de competências retroativas quando `competencias` não é informado. */
  meses: z.number().int().min(1).max(24).default(3),
  /** Restringe a execução a uma empresa. */
  empresaId: z.string().uuid().optional(),
  /** Regime considerado no calendário (default: catálogo completo do Lucro Real). */
  regime: z.enum(['simples', 'presumido', 'real', 'todos']).default('real'),
});
