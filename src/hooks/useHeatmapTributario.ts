import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CelulaHeatmap {
  mes: number;
  tributo: string;
  valor: number;
  intensidade: number;
  variacao_mom: number | null;
}

export interface HeatmapResponse {
  success: boolean;
  ano: number;
  empresa_id: string;
  celulas: CelulaHeatmap[];
  /**
   * Meses que TEM dado. Desde que a fonte virou `apuracoes_tributarias`, é o mês
   * com apuração calculada (antes era mês com faturamento lançado). Mes fora
   * desta lista nao tem celula: ele nao e zero, e desconhecido. Preencher com
   * zero fazia a ausencia virar vale do ano e variacao de -100% no mes seguinte.
   */
  meses_com_lancamento: number[];
  total_por_mes: number[];
  total_ano: number;
  max_valor: number;
  /** `mes_pico` e nulo no ano sem lancamento; `mes_vale` tambem com um mes so. */
  insights: { mes_pico: number | null; mes_vale: number | null };
  motivo?: 'sem_faturamento_no_ano' | 'sem_apuracao_no_ano';
  detalhe?: string;
}

export function useHeatmapTributario(empresaId?: string, ano?: number) {
  return useQuery({
    queryKey: ['heatmap-tributario', empresaId, ano],
    queryFn: async (): Promise<HeatmapResponse | null> => {
      if (!empresaId || !ano) return null;
      const { data, error } = await supabase.functions.invoke('gerar-heatmap-tributario', {
        body: { empresa_id: empresaId, ano },
      });
      if (error) throw error;
      return data as HeatmapResponse;
    },
    enabled: !!empresaId && !!ano,
    staleTime: 10 * 60 * 1000,
  });
}
