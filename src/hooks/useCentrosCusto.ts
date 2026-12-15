import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { useAuth } from '@/hooks/useAuth';
import { queryKeys } from '@/lib/query-keys';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type CentroCusto = Tables<'centros_custo'>;
export type CentroCustoInsert = TablesInsert<'centros_custo'>;
export type CentroCustoUpdate = TablesUpdate<'centros_custo'>;

export function useCentrosCusto(empresaId?: string) {
  return useQuery({
    queryKey: queryKeys.centrosCusto.porCodigo(empresaId),
    queryFn: async () => {
      let query = supabase.from('centros_custo').select('*').eq('ativo', true).order('codigo');

      if (empresaId && empresaId !== 'all') {
        query = query.eq('empresa_id', empresaId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as CentroCusto[];
    },
  });
}

export function useAllCentrosCusto() {
  return useQuery({
    queryKey: queryKeys.centrosCusto.todos(),
    queryFn: async () => {
      const { data, error } = await supabase.from('centros_custo').select('*').order('codigo');
      if (error) throw error;
      return data as CentroCusto[];
    },
  });
}

export function useCriarCentroCusto() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useAuth();

  return useMutation({
    mutationFn: async (centro: CentroCustoInsert) => {
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');
      const { empresa_id: _empresaIdIgnorada, ...dados } = centro;
      const { data, error } = await supabase
        .from('centros_custo')
        .insert({ ...dados, empresa_id: currentEmpresaId })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Pela raiz: alcança selects, prefetch e as listas por empresa (E-047).
      queryClient.invalidateQueries({ queryKey: queryKeys.centrosCusto.all() });
      toast.success('Centro de custo cadastrado com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao cadastrar centro de custo:', error);
      toast.error('Erro ao cadastrar centro de custo: ' + error.message);
    },
  });
}

export function useAtualizarCentroCusto() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CentroCustoUpdate }) => {
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');
      const { empresa_id: _empresaIdIgnorada, ...dados } = data;
      const { data: result, error } = await supabase
        .from('centros_custo')
        .update(dados)
        .eq('id', id)
        .eq('empresa_id', currentEmpresaId)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      // Pela raiz: alcança selects, prefetch e as listas por empresa (E-047).
      queryClient.invalidateQueries({ queryKey: queryKeys.centrosCusto.all() });
      toast.success('Centro de custo atualizado com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao atualizar centro de custo:', error);
      toast.error('Erro ao atualizar centro de custo: ' + error.message);
    },
  });
}

export function useExcluirCentroCusto() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');
      // Soft delete - apenas desativa
      const { error } = await supabase
        .from('centros_custo')
        .update({ ativo: false })
        .eq('id', id)
        .eq('empresa_id', currentEmpresaId);

      if (error) throw error;
    },
    onSuccess: () => {
      // Pela raiz: alcança selects, prefetch e as listas por empresa (E-047).
      queryClient.invalidateQueries({ queryKey: queryKeys.centrosCusto.all() });
      toast.success('Centro de custo desativado com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao desativar centro de custo:', error);
      toast.error('Erro ao desativar centro de custo: ' + error.message);
    },
  });
}

export function useReativarCentroCusto() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!currentEmpresaId) throw new Error('Empresa não selecionada');
      const { error } = await supabase
        .from('centros_custo')
        .update({ ativo: true })
        .eq('id', id)
        .eq('empresa_id', currentEmpresaId);

      if (error) throw error;
    },
    onSuccess: () => {
      // Pela raiz: alcança selects, prefetch e as listas por empresa (E-047).
      queryClient.invalidateQueries({ queryKey: queryKeys.centrosCusto.all() });
      toast.success('Centro de custo reativado com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao reativar centro de custo:', error);
      toast.error('Erro ao reativar centro de custo: ' + error.message);
    },
  });
}
