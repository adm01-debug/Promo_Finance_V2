import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { valorPostgrest } from '@/lib/postgrest-filtros';

// NOTE: movimentacoes are primarily created by triggers (transferências, pagamentos).
// Direct inserts should only be used for manual adjustments by admins.

export interface Movimentacao {
  id: string;
  empresa_id: string;
  conta_bancaria_id: string;
  tipo: 'entrada' | 'saida';
  descricao: string;
  valor: number;
  data_movimentacao: string;
  categoria_id?: string | null;
  conta_pagar_id?: string | null;
  conta_receber_id?: string | null;
  origem?: string | null;
  observacoes?: string | null;
  conciliada?: boolean | null;
  deleted_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface MovimentacaoInput {
  empresa_id: string;
  conta_bancaria_id: string;
  tipo: 'entrada' | 'saida';
  descricao: string;
  valor: number;
  data_movimentacao: string;
  categoria_id?: string;
  conta_pagar_id?: string;
  conta_receber_id?: string;
  origem?: string;
  observacoes?: string;
}

// Antes: `.limit(500)` fixo — além de truncar silenciosamente resultados
// maiores, a tela ainda renderizava as até 500 linhas inteiras no DOM de uma
// vez (E-024). Aqui paginamos via `range()` em páginas de 1000 (o teto por
// requisição do PostgREST) até esgotar o filtro ou atingir o teto de
// segurança; a virtualização da lista fica a cargo de quem consome o hook
// (ver src/pages/Movimentacoes.tsx).
const MOVIMENTACOES_PAGE_SIZE = 1000;
export const MOVIMENTACOES_SAFETY_CAP = 5000;

export interface MovimentacoesResult {
  items: Movimentacao[];
  // true quando o teto de segurança foi atingido — `items` NÃO contém todas
  // as movimentações do período/filtro selecionado, e qualquer total agregado
  // calculado sobre `items` (saldo, entradas, saídas) está incompleto.
  truncated: boolean;
}

export function useMovimentacoes(
  contaBancariaId?: string,
  filters?: { startDate?: string; endDate?: string }
) {
  return useQuery({
    queryKey: ['movimentacoes', contaBancariaId, filters],
    queryFn: async (): Promise<MovimentacoesResult> => {
      const todas: Movimentacao[] = [];
      let offset = 0;
      let truncated = false;

      while (offset < MOVIMENTACOES_SAFETY_CAP) {
        let query = supabase
          .from('movimentacoes')
          .select('*')
          .is('deleted_at', null)
          .order('data_movimentacao', { ascending: false });

        if (contaBancariaId) query = query.eq('conta_bancaria_id', contaBancariaId);
        if (filters?.startDate) query = query.gte('data_movimentacao', filters.startDate);
        if (filters?.endDate) query = query.lte('data_movimentacao', filters.endDate);

        const pageEnd = Math.min(offset + MOVIMENTACOES_PAGE_SIZE, MOVIMENTACOES_SAFETY_CAP) - 1;
        const { data, error } = await query.range(offset, pageEnd);
        if (error) throw error;

        const pagina = (data ?? []) as Movimentacao[];
        todas.push(...pagina);

        if (pagina.length < pageEnd - offset + 1) break; // última página
        offset += MOVIMENTACOES_PAGE_SIZE;
        if (offset >= MOVIMENTACOES_SAFETY_CAP) truncated = true;
      }

      return { items: todas, truncated };
    },
    staleTime: 2 * 60 * 1000,
  });
}

export function useCreateMovimentacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: MovimentacaoInput) => {
      const { data, error } = await supabase
        .from('movimentacoes')
        .insert({
          empresa_id: input.empresa_id,
          conta_bancaria_id: input.conta_bancaria_id,
          tipo: input.tipo,
          descricao: input.descricao,
          valor: input.valor,
          data_movimentacao: input.data_movimentacao,
          categoria_id: input.categoria_id,
          conta_pagar_id: input.conta_pagar_id,
          conta_receber_id: input.conta_receber_id,
          origem: input.origem,
          observacoes: input.observacoes,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      queryClient.invalidateQueries({ queryKey: ['views'] });
      queryClient.invalidateQueries({ queryKey: ['promo-finance', 'dashboard'] });
      toast.success('Movimentação registrada!');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao registrar movimentação: ${error.message}`);
    },
  });
}

export function useDeleteMovimentacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('movimentacoes')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      queryClient.invalidateQueries({ queryKey: ['views'] });
      toast.success('Movimentação removida!');
    },
    onError: (error: Error) => {
      toast.error(`Erro: ${error.message}`);
    },
  });
}

export interface TransferenciaInput {
  empresa_id: string;
  conta_bancaria_id: string;
  conta_destino_id: string;
  valor: number;
  descricao: string;
  data_transferencia: string;
  tipo?: string;
  observacoes?: string;
}

export function useTransferencias(empresaId?: string | null) {
  return useQuery({
    queryKey: ['transferencias', empresaId],
    // E-051: sem empresa, nenhuma requisição (a RLS misturaria as empresas).
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transferencias')
        .select('*')
        .eq('empresa_id', exigirEmpresa(empresaId))
        .order('data_transferencia', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    staleTime: 2 * 60 * 1000,
  });
}

export function useCreateTransferencia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: TransferenciaInput) => {
      const { data, error } = await supabase
        .from('transferencias')
        // TransferenciaInput.conta_bancaria_id é a conta de origem (coluna conta_origem_id).
        .insert({
          empresa_id: input.empresa_id,
          conta_origem_id: input.conta_bancaria_id,
          conta_destino_id: input.conta_destino_id,
          valor: input.valor,
          descricao: input.descricao,
          data_transferencia: input.data_transferencia,
          tipo: input.tipo,
          observacoes: input.observacoes,
          status: 'realizado',
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transferencias'] });
      queryClient.invalidateQueries({ queryKey: ['transferencias-intercompany'] });
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      queryClient.invalidateQueries({ queryKey: ['views'] });
      queryClient.invalidateQueries({ queryKey: ['promo-finance', 'dashboard'] });
      toast.success('Transferência realizada!');
    },
    onError: (error: Error) => {
      toast.error(`Erro na transferência: ${error.message}`);
    },
  });
}

export function useCancelTransferencia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('transferencias')
        .update({ status: 'cancelado', cancelado_em: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transferencias'] });
      queryClient.invalidateQueries({ queryKey: ['transferencias-intercompany'] });
      queryClient.invalidateQueries({ queryKey: ['movimentacoes'] });
      queryClient.invalidateQueries({ queryKey: ['views'] });
      toast.success('Transferência cancelada!');
    },
    onError: (error: Error) => {
      toast.error(`Erro: ${error.message}`);
    },
  });
}

export function useFormasPagamento(tipo?: 'entrada' | 'saida' | 'ambos') {
  return useQuery({
    queryKey: ['formas-pagamento', tipo],
    queryFn: async () => {
      let query = supabase
        .from('formas_pagamento' as never)
        .select('*')
        .eq('ativo', true)
        .order('nome');

      if (tipo && tipo !== 'ambos') {
        query = query.or(`tipo.eq.${valorPostgrest(tipo)},tipo.eq.ambos`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    staleTime: 10 * 60 * 1000,
  });
}

export function usePlanoContas() {
  return useQuery({
    queryKey: ['plano-contas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('plano_contas')
        .select('*')
        .eq('ativo', true)
        .order('codigo');

      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    staleTime: 10 * 60 * 1000,
  });
}
