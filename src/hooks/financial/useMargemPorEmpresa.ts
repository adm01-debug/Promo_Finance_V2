import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { valorPostgrest } from '@/lib/postgrest-filtros';
import { margemPorEmpresa, type MovimentoMargem } from '@/lib/tributario/margem-por-empresa';

/**
 * Margem média dos últimos 12 meses por empresa, derivada de `contas_receber`
 * (receita recebida) menos `contas_pagar` (despesa paga).
 *
 * O motor de recomendação usa esse número como proxy de saúde operacional
 * (`recomendar-empresa.ts:127`); sem ele, o desempate por rentabilidade
 * histórica nunca acontece.
 */
export function useMargemPorEmpresa() {
  return useQuery({
    queryKey: queryKeys.empresas.margem(),
    queryFn: async () => {
      const inicio = new Date();
      inicio.setUTCFullYear(inicio.getUTCFullYear() - 1);
      const desde = inicio.toISOString().slice(0, 10);

      const [receber, pagar] = await Promise.all([
        supabase
          .from('contas_receber' as never)
          .select('empresa_id, valor, valor_recebido, valor_final, data_recebimento, status')
          .is('deleted_at', null)
          // A margem é calculada sobre data_recebimento. O filtro tem de ser a
          // mesma data, senão título vencido antes da janela e recebido dentro
          // dela some do banco antes do cálculo.
          .or(`data_recebimento.gte.${valorPostgrest(desde)},data_recebimento.is.null`),
        supabase
          .from('contas_pagar' as never)
          .select('empresa_id, valor, valor_pago, data_pagamento, status')
          .is('deleted_at', null)
          .or(`data_pagamento.gte.${valorPostgrest(desde)},data_pagamento.is.null`),
      ]);
      // Margem é desempate opcional: falha aqui não pode derrubar a sugestão.
      if (receber.error || pagar.error) return {} as Record<string, number>;

      const receitas: MovimentoMargem[] = (receber.data ?? []).map((r: any) => ({
        empresa_id: r.empresa_id,
        valor: r.valor,
        valor_efetivo: r.valor_recebido,
        valor_final: r.valor_final,
        data_competencia: r.data_recebimento,
        status: r.status,
      }));
      const despesas: MovimentoMargem[] = (pagar.data ?? []).map((p: any) => ({
        empresa_id: p.empresa_id,
        valor: p.valor,
        valor_efetivo: p.valor_pago,
        valor_final: null,
        data_competencia: p.data_pagamento,
        status: p.status,
      }));

      return margemPorEmpresa(receitas, despesas);
    },
    staleTime: STALE_TIMES.static,
  });
}
