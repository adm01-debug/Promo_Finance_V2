import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { queryKeys } from '@/lib/query-keys';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type Empresa = Tables<'empresas'>;
export type EmpresaInsert = TablesInsert<'empresas'>;
export type EmpresaUpdate = TablesUpdate<'empresas'>;

export function useAllEmpresas(options?: { includeInactive?: boolean }) {
  return useQuery({
    queryKey: queryKeys.empresas.gestao(options?.includeInactive),
    queryFn: async () => {
      let q = supabase.from('empresas').select('*').order('razao_social');
      if (!options?.includeInactive) q = q.eq('ativo', true);
      const { data, error } = await q;
      if (error) throw error;
      return data as Empresa[];
    },
  });
}

export function useCriarEmpresa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (empresa: EmpresaInsert) => {
      const { data, error } = await supabase.from('empresas').insert(empresa).select().single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.empresas.all() });
      toast.success('Empresa cadastrada com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao cadastrar empresa:', error);
      toast.error('Erro ao cadastrar empresa: ' + error.message);
    },
  });
}

export function useAtualizarEmpresa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: EmpresaUpdate }) => {
      const { data: result, error } = await supabase
        .from('empresas')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.empresas.all() });
      toast.success('Empresa atualizada com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao atualizar empresa:', error);
      toast.error('Erro ao atualizar empresa: ' + error.message);
    },
  });
}

export function useExcluirEmpresa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Soft delete - apenas desativa
      const { error } = await supabase.from('empresas').update({ ativo: false }).eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.empresas.all() });
      toast.success('Empresa desativada com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao desativar empresa:', error);
      toast.error('Erro ao desativar empresa: ' + error.message);
    },
  });
}

export function useReativarEmpresa() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('empresas').update({ ativo: true }).eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.empresas.all() });
      toast.success('Empresa reativada com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao reativar empresa:', error);
      toast.error('Erro ao reativar empresa: ' + error.message);
    },
  });
}

/** Define a empresa padrão (`definir_empresa_padrao`, restrita a administradores no banco). */
export function useDefinirEmpresaPadrao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('definir_empresa_padrao', { _empresa_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.empresas.all() });
      toast.success('Empresa padrão definida com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Erro ao definir empresa padrão:', error);
      toast.error('Erro ao definir empresa padrão: ' + error.message);
    },
  });
}
