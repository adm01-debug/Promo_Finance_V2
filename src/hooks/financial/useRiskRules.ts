import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { logger } from '@/lib/logger';

/**
 * CRUD das regras de risco por empresa (`public.risk_rules`).
 *
 * A tabela tem RLS por `empresa_membro_ativo(empresa_id)`: qualquer membro lê;
 * escrita só para quem tem `has_role` admin/manager/operator (delete: admin/
 * manager). INSERT/UPDATE/DELETE barrado por RLS volta com `error = null` e
 * zero linhas, por isso toda escrita pede `.select('id')` e falha se nada
 * foi afetado.
 */
export interface RiskRule {
  id: string;
  empresa_id: string | null;
  name: string;
  description: string | null;
  condition: Json;
  score_impact: number;
  is_active: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface RiskRuleInput {
  name: string;
  description: string | null;
  condition: NonNullable<Json>;
  score_impact: number;
  is_active: boolean;
}

const COLUNAS =
  'id, empresa_id, name, description, condition, score_impact, is_active, created_at, updated_at';

/**
 * Valida o texto da condição: JSON válido e objeto não vazio. O formato interno
 * não é definido por nenhum motor hoje (tabela sem consumidor), então só se
 * garante que é um objeto JSON bem formado.
 */
export function validarCondicao(
  texto: string
): { ok: true; valor: NonNullable<Json> } | { ok: false; erro: string } {
  if (!texto.trim()) return { ok: false, erro: 'Informe a condição em JSON.' };
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'A condição não é um JSON válido.' };
  }
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    return {
      ok: false,
      erro: 'A condição deve ser um objeto JSON, por exemplo {"campo": "valor"}.',
    };
  }
  if (Object.keys(valor as Record<string, unknown>).length === 0) {
    return { ok: false, erro: 'A condição não pode ser um objeto vazio.' };
  }
  return { ok: true, valor: valor as NonNullable<Json> };
}

function exigirLinhaAfetada(data: Array<{ id: string }> | null, acao: string): void {
  if (!data?.length) {
    throw new Error(`Sem permissão para ${acao}: nenhum registro foi alterado.`);
  }
}

export function useRiskRules(empresaId?: string | null) {
  return useQuery<RiskRule[]>({
    queryKey: queryKeys.riskRules.list(empresaId),
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('risk_rules')
        .select(COLUNAS)
        .eq('empresa_id', empresaId as string)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as RiskRule[];
    },
    staleTime: STALE_TIMES.config,
  });
}

export function useCreateRiskRule(empresaId?: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: RiskRuleInput) => {
      if (!empresaId) throw new Error('Selecione uma empresa para criar a regra.');
      const { data, error } = await supabase
        .from('risk_rules')
        .insert([{ ...input, empresa_id: empresaId }])
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'criar a regra de risco');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.riskRules.all() });
      toast.success('Regra de risco criada');
    },
    onError: (error: Error) => {
      logger.error('Erro ao criar regra de risco:', error);
      toast.error(error.message || 'Erro ao criar a regra de risco');
    },
  });
}

export function useUpdateRiskRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<RiskRuleInput> & { id: string }) => {
      const { data, error } = await supabase
        .from('risk_rules')
        .update(patch)
        .eq('id', id)
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'alterar a regra de risco');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.riskRules.all() });
      toast.success('Regra de risco atualizada');
    },
    onError: (error: Error) => {
      logger.error('Erro ao atualizar regra de risco:', error);
      toast.error(error.message || 'Erro ao salvar a regra de risco');
    },
  });
}

export function useDeleteRiskRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('risk_rules').delete().eq('id', id).select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'excluir a regra de risco');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.riskRules.all() });
      toast.success('Regra de risco excluída');
    },
    onError: (error: Error) => {
      logger.error('Erro ao excluir regra de risco:', error);
      toast.error(error.message || 'Erro ao excluir a regra de risco');
    },
  });
}
