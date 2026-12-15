// HOOK: HISTÓRICO DE OPERAÇÕES ICMS / ST / DIFAL
// Leitura paginada de operacoes_icms por empresa (RLS: empresa_acessivel).

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface FiltrosOperacoesIcms {
  ufOrigem?: string;
  ufDestino?: string;
  /** YYYY-MM-DD, inclusivo */
  dataDe?: string;
  /** YYYY-MM-DD, inclusivo */
  dataAte?: string;
  ordem?: 'desc' | 'asc';
}

export interface OperacaoIcms {
  id: string;
  data_operacao: string;
  uf_origem: string;
  uf_destino: string;
  ncm: string | null;
  cfop: string | null;
  valor_operacao: number;
  icms_operacao_propria: number;
  icms_st: number;
  difal: number;
  fcp: number;
  valor_total_icms: number;
}

export interface PaginaOperacoesIcms {
  linhas: OperacaoIcms[];
  total: number;
}

const COLUNAS =
  'id, data_operacao, uf_origem, uf_destino, ncm, cfop, valor_operacao, icms_operacao_propria, icms_st, difal, fcp, valor_total_icms';

export function useOperacoesIcms(
  empresaId: string | null | undefined,
  filtros: FiltrosOperacoesIcms,
  pagina: number,
  tamanhoPagina: number
) {
  return useQuery({
    queryKey: ['operacoes-icms', empresaId, filtros, pagina, tamanhoPagina],
    enabled: !!empresaId,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<PaginaOperacoesIcms> => {
      const de = (pagina - 1) * tamanhoPagina;
      let query = supabase
        .from('operacoes_icms')
        .select(COLUNAS, { count: 'exact' })
        .eq('empresa_id', empresaId as string);

      if (filtros.ufOrigem) query = query.eq('uf_origem', filtros.ufOrigem);
      if (filtros.ufDestino) query = query.eq('uf_destino', filtros.ufDestino);
      if (filtros.dataDe) query = query.gte('data_operacao', filtros.dataDe);
      if (filtros.dataAte) query = query.lte('data_operacao', filtros.dataAte);

      const { data, error, count } = await query
        .order('data_operacao', { ascending: filtros.ordem === 'asc' })
        .order('id', { ascending: true })
        .range(de, de + tamanhoPagina - 1);

      if (error) throw error;
      return { linhas: (data ?? []) as OperacaoIcms[], total: count ?? 0 };
    },
  });
}
