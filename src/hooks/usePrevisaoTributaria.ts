// Hook: previsão de carga tributária (determinística, ancorada em faturamento_mensal)
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface PrevisaoMes {
  mes_offset: number;
  total_tributos: number;
  cbs: number;
  ibs: number;
  imposto_seletivo: number;
  confianca_pct: number;
}

export interface AcaoRecomendada {
  titulo: string;
  descricao: string;
  impacto_estimado_brl: number;
  prioridade: 'alta' | 'media' | 'baixa';
}

export interface PrevisaoTributaria {
  empresa_id: string;
  gerado_em: string;
  historico_meses: number;
  previsao_base: PrevisaoMes[];
  cenario_conservador_total: number;
  cenario_agressivo_total: number;
  acoes_recomendadas: AcaoRecomendada[];
  resumo_executivo: string;
  /**
   * `dados_reais`: projeção vem da carga efetiva apurada em `faturamento_mensal`.
   * `sem_historico`: histórico insuficiente — `previsao_base` vem vazio de propósito.
   */
  origem?: 'dados_reais' | 'sem_historico' | 'stub_deterministico';
  /** Carga efetiva apurada (% sobre receita) usada na projeção; null quando indefinida. */
  carga_efetiva_pct?: number | null;
  base_mensal?: number;
  dispersao_mensal?: number;
}

export function usePrevisaoTributaria(empresaId?: string) {
  const qc = useQueryClient();
  const queryKey = ['previsao-tributaria', empresaId];

  const query = useQuery<PrevisaoTributaria | null>({
    queryKey,
    queryFn: async () => {
      if (!empresaId) return null;
      const { data, error } = await supabase.functions.invoke('prever-carga-tributaria', {
        body: { empresa_id: empresaId, meses_historico: 12 },
      });
      if (error) {
        // A edge é determinística (sem Lovable AI Gateway): não há mais 429 de
        // rate-limit de IA nem 402 de crédito esgotado para traduzir aqui.
        throw error;
      }
      if (data?.error) throw new Error(data.error);
      return data as PrevisaoTributaria;
    },
    enabled: !!empresaId,
    staleTime: 30 * 60 * 1000,
    retry: false,
  });

  const regenerar = useMutation({
    mutationFn: async () => {
      await qc.invalidateQueries({ queryKey });
      return query.refetch();
    },
    onSuccess: () => toast.success('Análise regenerada'),
  });

  return { ...query, regenerar };
}
