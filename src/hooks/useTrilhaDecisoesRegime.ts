import { useQuery } from '@tanstack/react-query';
import { manterPaginaAnterior } from '@/lib/queryClient';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export type AcaoDecisaoRegime = 'simulated' | 'cache_hit' | 'decided' | 'exported';
export type FiltroIA = 'todos' | 'sim' | 'nao';
export type OrdemTrilha = 'desc' | 'asc';

export interface DecisaoRegimeFiltros {
  inicio?: string; // YYYY-MM-DD
  fim?: string;
  acao?: string; // 'todas' | AcaoDecisaoRegime
  ia?: FiltroIA;
  ordem?: OrdemTrilha;
  pagina?: number;
  porPagina?: number;
}

export interface DecisaoRegimeRow {
  id: string;
  created_at: string;
  user_id: string | null;
  empresa_id: string | null;
  ano: number | null;
  mes: number | null;
  action: string;
  parameters: Json | null;
  prompt: string | null;
  response: string | null;
  is_ai_justified: boolean;
  empresa: { razao_social: string | null; nome_fantasia: string | null } | null;
}

const COLUNAS =
  'id, created_at, user_id, empresa_id, ano, mes, action, parameters, prompt, response, is_ai_justified, empresa:empresas!tax_audit_trail_empresa_id_fkey(razao_social, nome_fantasia)';

/**
 * Trilha de decisões de regime tributário (tax_audit_trail), gravada pela edge
 * `decidir-regime`. Somente leitura; RLS `tax_audit_select` (admin ou empresa acessível).
 */
export function useTrilhaDecisoesRegime(filtros: DecisaoRegimeFiltros = {}) {
  const { pagina = 1, porPagina = 25, ordem = 'desc' } = filtros;
  return useQuery({
    queryKey: [
      'trilha-decisoes-regime',
      filtros.inicio,
      filtros.fim,
      filtros.acao,
      filtros.ia,
      ordem,
      pagina,
      porPagina,
    ],
    queryFn: async () => {
      let q = supabase
        .from('tax_audit_trail')
        .select(COLUNAS, { count: 'exact' })
        .order('created_at', { ascending: ordem === 'asc' });
      if (filtros.inicio) q = q.gte('created_at', `${filtros.inicio}T00:00:00`);
      if (filtros.fim) q = q.lte('created_at', `${filtros.fim}T23:59:59`);
      if (filtros.acao && filtros.acao !== 'todas') q = q.eq('action', filtros.acao);
      if (filtros.ia === 'sim') q = q.eq('is_ai_justified', true);
      else if (filtros.ia === 'nao') q = q.eq('is_ai_justified', false);
      const from = (pagina - 1) * porPagina;
      const { data, error, count } = await q.range(from, from + porPagina - 1);
      if (error) throw error;
      return { rows: (data ?? []) as unknown as DecisaoRegimeRow[], total: count ?? 0 };
    },
    meta: { escopo: 'decisoes-regime' },
    placeholderData: manterPaginaAnterior('decisoes-regime'),
  });
}
