import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { idsDoEscopo, type EscopoEmpresas } from '@/lib/escopoEmpresa';

export interface AcaoRecomendada {
  id: string;
  empresa_id: string | null;
  titulo: string;
  descricao: string;
  urgencia: 'baixa' | 'media' | 'alta' | 'critica';
  impacto_estimado: number | null;
  impacto_tipo: 'reais' | 'percentual' | 'score' | null;
  link_resolucao: string | null;
  fonte: string;
  ordem: number;
  gerado_em: string;
  expires_at: string;
}

/**
 * `escopo`: uma empresa, ou a lista de empresas da visão "Todas"
 * (DashboardExecutivo). Sem empresa, nenhuma requisição (E-051).
 */
export function useAcoesRecomendadas(escopo?: EscopoEmpresas) {
  const qc = useQueryClient();
  const ids = idsDoEscopo(escopo);
  const empresaId = typeof escopo === 'string' ? ids[0] : undefined;

  const list = useQuery({
    queryKey: ['acoes-recomendadas', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      if (ids.length === 0) throw new Error('Empresa não selecionada');
      const { data, error } = await supabase
        .from('acoes_recomendadas')
        .select('*')
        .in('empresa_id', ids)
        .gt('expires_at', new Date().toISOString())
        .order('ordem', { ascending: true })
        .limit(5);
      if (error) throw error;
      return (data ?? []) as AcaoRecomendada[];
    },
    staleTime: 5 * 60_000,
  });

  const regenerar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('gerar-acoes-recomendadas', {
        body: empresaId ? { empresa_id: empresaId } : {},
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('Ações recomendadas atualizadas');
      qc.invalidateQueries({ queryKey: ['acoes-recomendadas'] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });

  return { ...list, regenerar };
}
