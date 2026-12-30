import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { valorPostgrest } from '@/lib/postgrest-filtros';
import {
  mesclarRbt12,
  rbt12PorEmpresa,
  rbt12PorRecebimentos,
} from '@/lib/tributario/rbt12-por-empresa';

/**
 * RBT12 mais recente de cada empresa, lido de `regimes_simulados`.
 *
 * `public.empresas` não guarda receita bruta. Duas fontes, nesta prioridade:
 *
 * 1. `regimes_simulados.rbt12` — declaração explícita do usuário;
 * 2. `contas_receber` — soma do caixa efetivamente recebido nos últimos 12
 *    meses, para a empresa que nunca simulou regime.
 *
 * Sem esse dado a sugestão de CNPJ ignora o sublimite do Simples
 * (`recomendar-empresa.ts`), que é o critério que mais muda a resposta.
 */
export function useRbt12PorEmpresa() {
  return useQuery({
    queryKey: queryKeys.empresas.rbt12(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('regimes_simulados')
        .select('empresa_id, rbt12, data_simulacao')
        .order('data_simulacao', { ascending: false });
      if (error) throw error;
      const porSimulacao = rbt12PorEmpresa(data ?? []);

      const inicio = new Date();
      inicio.setUTCFullYear(inicio.getUTCFullYear() - 1);
      const { data: contas, error: erroContas } = await supabase
        .from('contas_receber')
        .select(
          'empresa_id, valor, valor_recebido, valor_final, data_emissao, data_vencimento, data_recebimento, status'
        )
        .is('deleted_at', null)
        // O cálculo usa data_recebimento (caixa efetivo). Filtrar por
        // data_vencimento descartava no banco o título vencido há mais de 12
        // meses que foi recebido dentro da janela, subestimando a receita.
        .or(
          `data_recebimento.gte.${valorPostgrest(inicio.toISOString().slice(0, 10))},data_recebimento.is.null`
        );
      // Caixa real é complemento: falhar aqui não pode derrubar a sugestão que
      // já funciona com as simulações.
      if (erroContas) return porSimulacao;

      return mesclarRbt12(porSimulacao, rbt12PorRecebimentos(contas ?? []));
    },
    staleTime: STALE_TIMES.static,
  });
}
