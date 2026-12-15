import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { logger } from '@/lib/logger';
import type {
  ConfiguracaoLegadaDuplicidade,
  RegraDuplicidadeInput,
  RegraDuplicidadeLinha,
} from '@/lib/duplicidade/regras';

/**
 * Regras de duplicidade por empresa (`public.regras_duplicidade`) e a configuração antiga
 * (`public.configuracoes_duplicidade`) que o banco usa quando a empresa não tem regra ativa.
 *
 * RLS: `empresa_acessivel(empresa_id)`. Escrita barrada por RLS volta com `error = null`
 * e zero linhas, por isso toda escrita pede `.select('id')` e falha se nada foi afetado.
 */
export interface RegraDuplicidade extends RegraDuplicidadeLinha {
  empresa_id: string;
  campos_validacao: string[];
  created_at: string | null;
}

const COLUNAS = 'id, empresa_id, campos_validacao, tempo_bloqueio_minutos, ativa, created_at';

function exigirLinhaAfetada(data: Array<{ id: string }> | null, acao: string): void {
  if (!data?.length) {
    throw new Error(`Sem permissão para ${acao}: nenhum registro foi alterado.`);
  }
}

export function useRegrasDuplicidade(empresaId?: string | null) {
  return useQuery<RegraDuplicidade[]>({
    queryKey: queryKeys.regrasDuplicidade.list(empresaId),
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('regras_duplicidade')
        .select(COLUNAS)
        .eq('empresa_id', empresaId as string)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: STALE_TIMES.config,
  });
}

/** Configuração ativa mais recente (fallback do banco quando não há regra ativa). */
export function useConfiguracaoDuplicidadeAtiva(empresaId?: string | null) {
  return useQuery<ConfiguracaoLegadaDuplicidade | null>({
    queryKey: queryKeys.regrasDuplicidade.configuracao(empresaId),
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('configuracoes_duplicidade')
        .select('versao, campos_validacao, tolerancia_dias')
        .eq('empresa_id', empresaId as string)
        .eq('ativo', true)
        .order('versao', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        versao: data.versao,
        tolerancia_dias: data.tolerancia_dias,
        campos_validacao: Array.isArray(data.campos_validacao)
          ? data.campos_validacao.filter((c): c is string => typeof c === 'string')
          : [],
      };
    },
    staleTime: STALE_TIMES.config,
  });
}

export function useCriarRegraDuplicidade(empresaId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: RegraDuplicidadeInput) => {
      if (!empresaId) throw new Error('Selecione uma empresa para criar a regra.');
      const { data, error } = await supabase
        .from('regras_duplicidade')
        .insert([{ ...input, empresa_id: empresaId }])
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'criar a regra de duplicidade');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.regrasDuplicidade.all() });
      toast.success('Regra de duplicidade criada');
    },
    onError: (error: Error) => {
      logger.error('Erro ao criar regra de duplicidade:', error);
      toast.error(error.message || 'Erro ao criar a regra de duplicidade');
    },
  });
}

export function useAtualizarRegraDuplicidade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<RegraDuplicidadeInput> & { id: string }) => {
      const { data, error } = await supabase
        .from('regras_duplicidade')
        .update(patch)
        .eq('id', id)
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'alterar a regra de duplicidade');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.regrasDuplicidade.all() });
      toast.success('Regra de duplicidade atualizada');
    },
    onError: (error: Error) => {
      logger.error('Erro ao atualizar regra de duplicidade:', error);
      toast.error(error.message || 'Erro ao salvar a regra de duplicidade');
    },
  });
}

export function useExcluirRegraDuplicidade() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('regras_duplicidade')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'excluir a regra de duplicidade');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.regrasDuplicidade.all() });
      toast.success('Regra de duplicidade excluída');
    },
    onError: (error: Error) => {
      logger.error('Erro ao excluir regra de duplicidade:', error);
      toast.error(error.message || 'Erro ao excluir a regra de duplicidade');
    },
  });
}
