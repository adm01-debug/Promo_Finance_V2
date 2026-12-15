// HOOK: CRUD Faturamento + Folha mensal

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

// A RPC ainda não consta em types.ts, que é gerado do banco.
type ClienteArquivo = {
  rpc: (
    nome: 'arquivar_competencia_financeira',
    args: { p_tabela: 'faturamento_mensal' | 'folha_pagamento'; p_id: string }
  ) => PromiseLike<{ error: { message: string } | null }>;
};

/** Retira o mês da tela e guarda a linha inteira no arquivo. Nada é apagado. */
async function arquivarCompetencia(tabela: 'faturamento_mensal' | 'folha_pagamento', id: string) {
  const { error } = await (supabase as unknown as ClienteArquivo).rpc(
    'arquivar_competencia_financeira',
    { p_tabela: tabela, p_id: id }
  );
  if (error) throw new Error(error.message);
}

export interface FaturamentoRow {
  id: string;
  empresa_id: string;
  ano: number;
  mes: number;
  receita_bruta: number;
  receita_servicos: number;
  receita_revenda: number;
  receita_industria: number;
  receita_exportacao: number;
  // Opcional porque o import de CSV (src/lib/csv-importer.ts) não envia este
  // campo: o HEADER_FATURAMENTO é lista de colunas obrigatórias, e exigir
  // `valor_impostos` ali invalidaria todo CSV já em uso. A tela envia.
  valor_impostos?: number;
  observacoes?: string | null;
}

export interface FolhaRow {
  id: string;
  empresa_id: string;
  ano: number;
  mes: number;
  salarios: number;
  pro_labore: number;
  encargos: number;
  total_folha: number;
  numero_funcionarios?: number | null;
  observacoes?: string | null;
}

export function useHistoricoFinanceiro(empresaId?: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const faturamentoQuery = useQuery({
    queryKey: ['historico-faturamento', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('faturamento_mensal')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('ano', { ascending: false })
        .order('mes', { ascending: false });
      if (error) throw error;
      return (data || []) as FaturamentoRow[];
    },
    enabled: !!empresaId,
  });

  const folhaQuery = useQuery({
    queryKey: ['historico-folha', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('folha_pagamento')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('ano', { ascending: false })
        .order('mes', { ascending: false });
      if (error) throw error;
      return (data || []) as FolhaRow[];
    },
    enabled: !!empresaId,
  });

  const upsertFaturamento = useMutation({
    mutationFn: async (row: Omit<FaturamentoRow, 'id'>) => {
      const { error } = await supabase.from('faturamento_mensal').upsert(
        {
          ...row,
          mes_referencia: `${row.ano}-${String(row.mes).padStart(2, '0')}-01`,
          created_by: user?.id ?? null,
        },
        { onConflict: 'empresa_id,ano,mes' }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Faturamento salvo');
      queryClient.invalidateQueries({ queryKey: ['historico-faturamento', empresaId] });
      queryClient.invalidateQueries({ queryKey: ['faturamento-mensal', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const upsertFolha = useMutation({
    mutationFn: async (row: Omit<FolhaRow, 'id'>) => {
      const { error } = await supabase.from('folha_pagamento').upsert(
        {
          ...row,
          mes_referencia: `${row.ano}-${String(row.mes).padStart(2, '0')}-01`,
          created_by: user?.id ?? null,
        },
        { onConflict: 'empresa_id,ano,mes' }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Folha salva');
      queryClient.invalidateQueries({ queryKey: ['historico-folha', empresaId] });
      queryClient.invalidateQueries({ queryKey: ['folha-pagamento', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const arquivarFaturamento = useMutation({
    mutationFn: (id: string) => arquivarCompetencia('faturamento_mensal', id),
    onSuccess: () => {
      toast.success('Faturamento arquivado');
      queryClient.invalidateQueries({ queryKey: ['historico-faturamento', empresaId] });
      queryClient.invalidateQueries({ queryKey: ['faturamento-mensal', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const arquivarFolha = useMutation({
    mutationFn: (id: string) => arquivarCompetencia('folha_pagamento', id),
    onSuccess: () => {
      toast.success('Folha arquivada');
      queryClient.invalidateQueries({ queryKey: ['historico-folha', empresaId] });
      queryClient.invalidateQueries({ queryKey: ['folha-pagamento', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    faturamento: faturamentoQuery.data || [],
    folha: folhaQuery.data || [],
    isLoading: faturamentoQuery.isLoading || folhaQuery.isLoading,
    upsertFaturamento,
    upsertFolha,
    arquivarFaturamento,
    arquivarFolha,
  };
}
