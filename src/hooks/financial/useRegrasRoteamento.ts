import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { logger } from '@/lib/logger';
import { sounds } from '@/lib/sound-feedback';

import type { RegraRoteamento } from './types';

/**
 * CRUD das regras de roteamento multi-CNPJ (`public.regras_roteamento_financeiro`).
 *
 * Por que existe: a aba "Roteamento Inteligente" mantinha as regras em `useState`
 * com empresas e contas bancárias inventadas — nada era lido nem gravado, e o
 * toast dizia "criada" para um dado que morria no refresh. A tabela já existia,
 * com RLS por empresa (policy "Empresa-based access").
 *
 * Coluna `ativo` é a viva: é a que `useEmpresasConfig` filtra. A tabela carrega
 * também uma coluna duplicada `ativa` (criada por migration de reconciliação,
 * ninguém lê). Toda escrita grava as duas com o mesmo valor para que a duplicata
 * nunca divirja.
 */
export type { RegraRoteamento };

export interface CondicaoRegra {
  campo: string;
  operador: string;
  valor: unknown;
}

const COLUNAS =
  'id, empresa_id, nome, condicoes, conta_bancaria_id, prioridade, ativo, created_at, updated_at';

/** Lê as condições do JSONB sem confiar no formato gravado. */
export function lerCondicoes(condicoes: RegraRoteamento['condicoes']): CondicaoRegra[] {
  if (!Array.isArray(condicoes)) return [];
  const saida: CondicaoRegra[] = [];
  for (const item of condicoes) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const bruto = item as Record<string, unknown>;
    if (bruto.campo === undefined || bruto.operador === undefined) continue;
    saida.push({
      campo: String(bruto.campo),
      operador: String(bruto.operador),
      valor: bruto.valor,
    });
  }
  return saida;
}

export function useRegrasRoteamento(empresaId?: string, opcoes: { enabled?: boolean } = {}) {
  return useQuery<RegraRoteamento[]>({
    queryKey: queryKeys.regrasRoteamento.list(empresaId),
    enabled: opcoes.enabled ?? true,
    queryFn: async () => {
      let query = supabase
        .from('regras_roteamento_financeiro')
        .select(COLUNAS)
        .order('prioridade', { ascending: true })
        .order('created_at', { ascending: true });

      if (empresaId && empresaId !== 'all') query = query.eq('empresa_id', empresaId);

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as RegraRoteamento[];
    },
    staleTime: STALE_TIMES.config,
  });
}

export interface RegraRoteamentoInput {
  empresa_id: string;
  nome: string;
  conta_bancaria_id: string | null;
  prioridade: number;
  ativo: boolean;
  condicoes: CondicaoRegra[];
}

export function useCreateRegraRoteamento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: RegraRoteamentoInput) => {
      const { error } = await supabase.from('regras_roteamento_financeiro').insert([
        {
          empresa_id: input.empresa_id,
          nome: input.nome,
          conta_bancaria_id: input.conta_bancaria_id,
          prioridade: input.prioridade,
          ativo: input.ativo,
          ativa: input.ativo,
          condicoes: input.condicoes as unknown as Json,
        },
      ]);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.regrasRoteamento.all() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.contasBancarias.all() });
      toast.success('Regra de roteamento criada');
      sounds.success();
    },
    onError: (error: Error) => {
      logger.error('Erro ao criar regra de roteamento:', error);
      toast.error(error.message || 'Erro ao criar a regra de roteamento');
      sounds.error();
    },
  });
}

export function useUpdateRegraRoteamento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<RegraRoteamentoInput> & { id: string }) => {
      const patch: Record<string, unknown> = { ...input };
      if (input.condicoes !== undefined) patch.condicoes = input.condicoes as unknown as Json;
      // `ativa` é a coluna duplicada e morta: segue sempre o valor de `ativo`.
      if (input.ativo !== undefined) patch.ativa = input.ativo;

      const { error } = await supabase
        .from('regras_roteamento_financeiro')
        .update(patch)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.regrasRoteamento.all() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.contasBancarias.all() });
      sounds.success();
    },
    onError: (error: Error) => {
      logger.error('Erro ao atualizar regra de roteamento:', error);
      toast.error(error.message || 'Erro ao salvar a regra de roteamento');
      sounds.error();
    },
  });
}

export function useDeleteRegraRoteamento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('regras_roteamento_financeiro').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.regrasRoteamento.all() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.contasBancarias.all() });
      toast.success('Regra de roteamento excluída');
      sounds.success();
    },
    onError: (error: Error) => {
      logger.error('Erro ao excluir regra de roteamento:', error);
      toast.error(error.message || 'Erro ao excluir a regra de roteamento');
      sounds.error();
    },
  });
}
