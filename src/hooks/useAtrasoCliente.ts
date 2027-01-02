import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { mensagemDoErroDaExcecao } from '@/lib/atrasoCliente';
import type { ResultadoPodeVender, SituacaoCredito, VendaExcecao } from '@/lib/atrasoCliente';

/** E723 - cliente e pedido em atraso (a tabela e mantida pelo gatilho do banco). */
export function useSituacaoCredito(empresaId?: string) {
  return useQuery({
    queryKey: ['cliente_situacao_credito', empresaId],
    // Sem empresa o filtro cai e a RLS devolve varias empresas juntas.
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cliente_situacao_credito')
        .select('*')
        .eq('empresa_id', empresaId as string)
        .order('dias_atraso', { ascending: false });
      if (error) throw error;
      return (data ?? []) as SituacaoCredito[];
    },
  });
}

/** E723 - liberacoes vivas (nao revogadas) da empresa. */
export function useExcecoesDeVenda(empresaId?: string) {
  return useQuery({
    queryKey: ['venda_excecoes', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('venda_excecoes')
        .select('*')
        .eq('empresa_id', empresaId as string)
        .is('revogado_em', null)
        .order('liberado_em', { ascending: false });
      if (error) throw error;
      return (data ?? []) as VendaExcecao[];
    },
  });
}

/** E723 - a trava que o sistema que emite a venda consulta. */
export function usePodeVenderPara(clienteId?: string | null, pedidoNumero?: string | null) {
  return useQuery({
    queryKey: ['pode_vender_para', clienteId, pedidoNumero],
    enabled: !!clienteId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pode_vender_para', {
        p_cliente_id: clienteId as string,
        p_pedido_numero: pedidoNumero ?? '',
      });
      if (error) throw error;
      return data as unknown as ResultadoPodeVender;
    },
  });
}

export function useLiberarExcecao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      clienteId: string;
      pedidoNumero: string;
      justificativa: string;
      validadeDias: number;
    }) => {
      const { data, error } = await supabase.rpc('liberar_excecao_venda', {
        p_cliente_id: input.clienteId,
        p_pedido_numero: input.pedidoNumero,
        p_justificativa: input.justificativa,
        p_validade_dias: input.validadeDias,
      });
      if (error) throw error;
      return data as unknown as Record<string, unknown>;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['venda_excecoes'] });
      qc.invalidateQueries({ queryKey: ['pode_vender_para'] });
      toast.success(
        data?.assinou_dono
          ? 'Assinatura do dono registrada: o pedido esta liberado.'
          : data?.precisa_do_dono
            ? 'Liberacao registrada. Falta a assinatura do dono (45 dias ou mais).'
            : 'Pedido liberado.'
      );
    },
    onError: (e: Error) => toast.error(mensagemDoErroDaExcecao(e.message)),
  });
}

export function useRevogarExcecao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { excecaoId: string; motivo: string }) => {
      const { data, error } = await supabase.rpc('revogar_excecao_venda', {
        p_excecao_id: input.excecaoId,
        p_motivo: input.motivo,
      });
      if (error) throw error;
      return data as unknown as Record<string, unknown>;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['venda_excecoes'] });
      qc.invalidateQueries({ queryKey: ['pode_vender_para'] });
      toast.success('Liberacao revogada: o pedido volta a ficar travado.');
    },
    onError: (e: Error) => toast.error(mensagemDoErroDaExcecao(e.message)),
  });
}

/** E723 - recalculo manual (o agendamento diario tambem faz isso). */
export function useRecalcularAtraso() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (empresaId?: string) => {
      const { data, error } = await supabase.rpc('recalcular_atraso_dos_clientes', {
        p_empresa_id: empresaId ?? null,
      });
      if (error) throw error;
      return data as unknown as {
        chaves?: number;
        mudou?: number;
        por_faixa?: Record<string, number>;
      };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['cliente_situacao_credito'] });
      toast.success(
        `Atraso recalculado: ${data?.chaves ?? 0} pedido(s) conferido(s), ${data?.mudou ?? 0} mudaram.`
      );
    },
    onError: (e: Error) => toast.error(mensagemDoErroDaExcecao(e.message)),
  });
}
