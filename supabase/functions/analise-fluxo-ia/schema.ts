import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  saldo_atual: z.number(),
  saldo_final: z.number(),
  total_receitas: z.number(),
  total_despesas: z.number(),
  dias_projecao: z.number().int(),
  dias_cobertura: z.number(),
  dias_negativos: z.number().int(),
  probabilidade_ruptura: z.number().min(0).max(100),
  cenario: z.string(),
  variacao_saldo: z.number(),
  margem_operacional: z.number(),
});
