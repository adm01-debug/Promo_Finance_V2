import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  periodo_inicio: z.string().min(1),
  periodo_fim: z.string().min(1),
  escopos: z.array(z.enum(['financeiro', 'tributario', 'sistema', 'conformidade'])).min(1),
  // Obrigatório quando o pacote inclui algum escopo com dado por empresa
  // (financeiro/tributario/conformidade). "sistema" (audit_logs) não tem
  // empresa_id — é trilha de plataforma, não de tenant.
  empresa_id: z.string().uuid().optional(),
  // FIN-08: o pacote tem até 50.000 linhas por escopo de trilha/dado
  // financeiro. Gerar sem justificativa registrada impedia saber por que
  // alguém tirou o dado da plataforma.
  justificativa: z.string().trim().min(10).max(500),
});
