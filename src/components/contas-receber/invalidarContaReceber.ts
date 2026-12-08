import type { QueryClient } from '@tanstack/react-query';

/**
 * Etapa 164: raizes das leituras que o drawer de conta a receber faz por conta.
 * Declaradas aqui (e nao no componente) para que leitor e invalidador usem a
 * mesma chave e o verificador da etapa 169 enxergue as duas pontas.
 */
export const COBRANCAS_CONTA_RECEBER = ['cobrancas-conta-receber'];
export const ACORDOS_CONTA_RECEBER = ['acordos-conta-receber'];
export const BOLETOS_CONTA_RECEBER = ['boletos-conta-receber'];
/** Etapa 167: os KPIs do dashboard contam boletos pendentes; mudar boleto muda o KPI. */
export const DASHBOARD_KPIS = ['dashboard-kpis'];

/**
 * Escrever em boletos, execucoes_cobranca ou acordos_parcelamento precisa
 * derrubar as leituras que o drawer faz por conta — sem isso o painel de
 * detalhes continua mostrando o estado anterior ate o staleTime vencer.
 * Invalida por prefixo, o que cobre todas as contas e nao so a que mudou.
 */
export function invalidarContaReceber(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
  queryClient.invalidateQueries({ queryKey: [...COBRANCAS_CONTA_RECEBER] });
  queryClient.invalidateQueries({ queryKey: [...ACORDOS_CONTA_RECEBER] });
  queryClient.invalidateQueries({ queryKey: [...BOLETOS_CONTA_RECEBER] });
  queryClient.invalidateQueries({ queryKey: [...DASHBOARD_KPIS] });
}

export const chavesContaReceber = {
  cobrancas: (contaId: string | undefined) => [...COBRANCAS_CONTA_RECEBER, contaId] as const,
  acordos: (contaId: string | undefined) => [...ACORDOS_CONTA_RECEBER, contaId] as const,
  boletos: (contaId: string | undefined) => [...BOLETOS_CONTA_RECEBER, contaId] as const,
};
