// HOOK: detalhe por tributo de um cenário de elisão fiscal (somente leitura)

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { agruparTributos, type LinhaTributoLida } from '@/lib/contabilidade/tributos-detalhados';

const COLUNAS =
  'id, tributo, regime, base_calculo, aliquota, valor_apurado, creditos, base_legal, memoria_calculo';

/**
 * Lê as linhas de `simulacao_tributos_detalhados` do cenário (`simulacao_id` =
 * `elisao_simulacoes_regime.id`), sempre filtradas também pela empresa. Cenários antigos, criados
 * antes da gravação do detalhe, devolvem lista vazia.
 */
export function useTributosDetalhadosSimulacao(
  simulacaoId: string | undefined,
  empresaId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: ['simulacao_tributos_detalhados', empresaId, simulacaoId],
    enabled: enabled && !!simulacaoId && !!empresaId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('simulacao_tributos_detalhados')
        .select(COLUNAS)
        .eq('simulacao_id', simulacaoId as string)
        .eq('empresa_id', empresaId as string);
      // PostgrestError não é `Error`: sem isso a UI mostraria "[object Object]".
      if (error) throw new Error(error.message);
      return agruparTributos((data ?? []) as LinhaTributoLida[]);
    },
  });
}
