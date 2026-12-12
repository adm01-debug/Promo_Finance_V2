// HOOK: useDRETributaria (P10)
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface DRETributaria {
  periodo: string;
  receita_bruta: number;
  deducoes: {
    cbs: number;
    ibs: number;
    imposto_seletivo: number;
    pis: number;
    cofins: number;
    icms: number;
    iss: number;
    total: number;
  };
  /** Rateio por esfera, presente quando a view mensal concorda com o faturamento. */
  tributos_federal?: number;
  tributos_municipal?: number;
  decomposicao?: 'por_esfera' | 'nao_disponivel';
  receita_liquida: number;
  /** null: não há despesas lançadas para a competência (não é calculado). */
  custos: number | null;
  lucro_bruto: number | null;
  irpj: number | null;
  csll: number | null;
  lucro_liquido: number | null;
  carga_tributaria_pct: number;
  comparativo_regime_otimo: {
    regime: string;
    tributos_estimados: number;
    economia_potencial: number;
  } | null;
  observacoes?: string[];
  regime_tributario?: string;
}

export function useDRETributaria(empresaId?: string, periodo?: string) {
  return useQuery({
    queryKey: ['dre-tributaria', empresaId, periodo],
    queryFn: async () => {
      if (!empresaId || !periodo) return null;
      const { data, error } = await supabase.functions.invoke('gerar-dre-tributaria', {
        body: { empresa_id: empresaId, periodo },
      });
      if (error) throw error;
      return (data as { dre?: DRETributaria } | null)?.dre ?? null;
    },
    enabled: !!empresaId && !!periodo,
    staleTime: 30 * 60 * 1000,
  });
}
