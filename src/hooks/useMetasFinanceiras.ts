import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { enfileirarOperacao } from '@/lib/offline/fila-offline';

/** Avisa o banner offline que há item novo na fila. */
function notificarFilaOffline() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('offline-queue:changed'));
}

export interface MetaFinanceira {
  id: string;
  titulo: string;
  tipo: string;
  valor_meta: number;
  ano: number;
  mes: number;
  ativo?: boolean;
  created_by?: string;
  created_at?: string;
}

export function useMetasFinanceiras(ano?: number, mes?: number) {
  return useQuery({
    queryKey: ['metas-financeiras', ano, mes],
    queryFn: async () => {
      let query = supabase
        .from('metas_financeiras')
        .select('*')
        .eq('ativo', true)
        .order('ano', { ascending: false })
        .order('mes');
      if (ano) query = query.eq('ano', ano);
      if (mes) query = query.eq('mes', mes);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as MetaFinanceira[];
    },
  });
}

export function useCreateMeta() {
  const qc = useQueryClient();
  const { user, currentEmpresaId } = useAuth();
  return useMutation({
    mutationFn: async (input: {
      titulo: string;
      tipo: string;
      valor_meta: number;
      ano: number;
      mes: number;
    }) => {
<<<<<<< HEAD
      // Sem empresa_id a RLS de metas_financeiras recusa o cadastro.
      if (!currentEmpresaId) throw new Error('Selecione uma empresa antes de criar a meta');
      const payload = { ...input, user_id: user?.id ?? null, empresa_id: currentEmpresaId };
=======
      const payload = { ...input, user_id: user?.id ?? null };
>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const enfileirada = await enfileirarOperacao({
          tipo: 'criar_meta',
          tabela: 'metas_financeiras',
          acao: 'insert',
          payload,
        });
        if (!enfileirada) throw new Error('Sem conexão e sem armazenamento local disponível');
        notificarFilaOffline();
        return enfileirada;
      }
      const { data, error } = await supabase
        .from('metas_financeiras')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['metas-financeiras'] });
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      toast.success(
        offline
          ? `Meta "${variables.titulo}" salva offline e será sincronizada ao reconectar`
          : 'Meta criada!'
      );
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}

export function useUpdateMeta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      titulo?: string;
      tipo?: string;
      mes?: number;
      valor_meta?: number;
      ativo?: boolean;
    }) => {
      // .single() faz a recusa por RLS (0 linhas) virar erro em vez de falso sucesso.
      const { error } = await supabase
        .from('metas_financeiras')
        .update(data)
        .eq('id', id)
        .select('id')
        .single();
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['metas-financeiras'] });
      toast.success('Meta atualizada!');
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}

export function useDeleteMeta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const enfileirada = await enfileirarOperacao({
          tipo: 'remover_meta',
          tabela: 'metas_financeiras',
          acao: 'update',
          payload: { ativo: false },
          filtro: { coluna: 'id', valor: id },
        });
        if (!enfileirada) throw new Error('Sem conexão e sem armazenamento local disponível');
        notificarFilaOffline();
        return;
      }
      const { error } = await supabase
        .from('metas_financeiras')
        .update({ ativo: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['metas-financeiras'] });
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      toast.success(offline ? 'Remoção salva offline e será sincronizada' : 'Meta removida!');
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}

export function useHistoricoScoreSaude() {
  return useQuery({
    queryKey: ['historico-score-saude'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('historico_score_saude')
        .select('*')
        .order('data_calculo', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data || [];
    },
  });
}

export function useRecomendacoesIA() {
  return useQuery({
    queryKey: ['recomendacoes-metas-ia'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('recomendacoes_metas_ia')
        .select('*')
        .eq('aplicada', false)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
  });
}
