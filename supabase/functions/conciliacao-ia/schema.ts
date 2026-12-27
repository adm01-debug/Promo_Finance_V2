import { z } from '../_shared/zod.ts';

export const TransacaoExtratoSchema = z.object({
  id: z.string(),
  data: z.string(),
  descricao: z.string(),
  valor: z.number(),
  tipo: z.enum(['credito', 'debito']),
});

export const LancamentoSistemaSchema = z.object({
  id: z.string(),
  tipo: z.enum(['pagar', 'receber']),
  entidade: z.string(),
  descricao: z.string().optional(),
  valor: z.number(),
  dataVencimento: z.string(),
  documento: z.string().optional(),
});

// Limites adicionados como mitigação GHSA-mrhx-c7xc-m3w5 (zod v3 DoS por array).
// Extrato mensal típico < 300 lançamentos; feedback histórico raramente > 50.
export const RequestSchema = z.object({
  transacoes: z.array(TransacaoExtratoSchema).max(500),
  lancamentos: z.array(LancamentoSistemaSchema).max(500),
  historicoFeedback: z.array(z.any()).max(200).optional(),
});
