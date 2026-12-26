import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    faturamentoAnual: z.number().nonnegative(),
    percentualServicos: z.number().min(0).max(100),
    pisCofinsAtual: z.number().optional(),
    icmsAtual: z.number().optional(),
    issAtual: z.number().optional(),
    setor: z.string().optional(),
  })
  .passthrough();
