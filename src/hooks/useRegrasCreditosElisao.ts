import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type {
  RegraCreditoInsert,
  RegraCreditoRow,
} from '@/lib/tributario/elisao/regras-creditos-schema';
import type { AplicacaoRegraCredito } from '@/lib/tributario/elisao/regras-creditos';

/**
 * Catálogo global public.elisao_regras_creditos (sem empresa_id). RLS: SELECT para
 * authenticated; escrita para administradores. Não há exclusão: a auditoria
 * (elisao_creditos_auditoria.regra_id) referencia a regra, então o caminho é desativar.
 */
export const REGRAS_CREDITOS_KEY = ['elisao-regras-creditos'] as const;

const mensagemErro = (error: { code?: string; message: string }): string =>
  error.code === '23505'
    ? 'Já existe uma regra com este código.'
    : error.code === '23514'
      ? 'Alíquota deve estar entre 0 e 100.'
      : error.code === '42501'
        ? 'Sem permissão: apenas administradores alteram as regras de crédito.'
        : error.message;

export function useRegrasCreditosElisao() {
  const queryClient = useQueryClient();

  const lista = useQuery({
    queryKey: REGRAS_CREDITOS_KEY,
    queryFn: async (): Promise<RegraCreditoRow[]> => {
      const { data, error } = await supabase
        .from('elisao_regras_creditos')
        .select('*')
        .order('codigo');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });

  const ativas = useMemo(() => (lista.data ?? []).filter((r) => r.ativo), [lista.data]);

  const aoSucesso = (msg: string) => () => {
    queryClient.invalidateQueries({ queryKey: REGRAS_CREDITOS_KEY });
    // A auditoria embute a regra (regra:elisao_regras_creditos(*)): recarrega junto.
    queryClient.invalidateQueries({ queryKey: ['elisao-creditos-auditoria'] });
    queryClient.invalidateQueries({ queryKey: ['elisao_auditoria'] });
    toast.success(msg);
  };
  const aoFalhar = (prefixo: string) => (error: { code?: string; message: string }) =>
    toast.error(`${prefixo}: ${mensagemErro(error)}`);

  const criar = useMutation({
    mutationFn: async (payload: RegraCreditoInsert) => {
      const { error } = await supabase.from('elisao_regras_creditos').insert(payload);
      if (error) throw error;
    },
    onSuccess: aoSucesso('Regra criada'),
    onError: aoFalhar('Erro ao criar regra'),
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: RegraCreditoInsert }) => {
      const { error } = await supabase.from('elisao_regras_creditos').update(payload).eq('id', id);
      if (error) throw error;
    },
    onSuccess: aoSucesso('Regra atualizada'),
    onError: aoFalhar('Erro ao atualizar regra'),
  });

  const alternarAtivo = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase
        .from('elisao_regras_creditos')
        .update({ ativo })
        .eq('id', id);
      if (error) throw error;
      return ativo;
    },
    onSuccess: (ativo) => aoSucesso(ativo ? 'Regra ativada' : 'Regra desativada')(),
    onError: aoFalhar('Erro ao alterar status'),
  });

  return { lista, ativas, criar, atualizar, alternarAtivo };
}

/** Grava na auditoria a regra do catálogo aplicada ao crédito (regra, metodologia e valor). */
export function useAplicarRegraCreditoElisao() {
  const queryClient = useQueryClient();

  // empresaId é o do próprio crédito (a Auditoria usa o seletor da página, não a empresa do auth).
  return useMutation({
    mutationFn: async ({
      id,
      empresaId,
      aplicacao,
    }: {
      id: string;
      empresaId: string;
      aplicacao: AplicacaoRegraCredito;
    }) => {
      const { data, error } = await supabase
        .from('elisao_creditos_auditoria')
        .update({
          regra_id: aplicacao.regra_id,
          metodologia_aplicada: aplicacao.metodologia_aplicada,
          ...(aplicacao.valor_credito_calculado !== null && {
            valor_credito_calculado: aplicacao.valor_credito_calculado,
          }),
        })
        .eq('id', id)
        .eq('empresa_id', empresaId)
        // Decisão tomada (aprovado/rejeitado) não é reescrita por mudança no catálogo.
        .in('status_aprovacao', ['pendente', 'em_revisao'])
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Crédito já decidido ou não encontrado.');
    },
    onSuccess: (_data, { empresaId }) => {
      queryClient.invalidateQueries({ queryKey: ['elisao-creditos-auditoria', empresaId] });
      queryClient.invalidateQueries({ queryKey: ['elisao_auditoria', empresaId] });
      toast.success('Regra aplicada e registrada na auditoria');
    },
    onError: (e: Error) => toast.error(`Erro ao aplicar regra: ${e.message}`),
  });
}
