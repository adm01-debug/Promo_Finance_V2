import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
  EVENTO_ETAPA_SIMULADA,
  type EtapaRegua,
  type EventoSimulacao,
  type MudancaOrdem,
} from '@/lib/cobranca/reguaEtapas';

/**
 * Etapas da régua (`regua_cobranca_etapas`: regua_id, template_id, dias_offset,
 * ordem, ativo). A tabela não tem `empresa_id`: o escopo vem da régua dona
 * (`regua_cobranca.empresa_id`) e a RLS confere via `empresa_acessivel` na régua.
 * Escrita é só de admin (policy `regua_cobranca_etapas_tenant_write`).
 */

/**
 * RLS que barra `INSERT`/`UPDATE`/`DELETE` devolve `error = null` e zero linhas:
 * sem esta checagem a tela mostraria sucesso com o banco intacto.
 */
function exigirLinhaAfetada(data: Array<{ id: string }> | null, acao: string): void {
  if (!data?.length) {
    throw new Error(`Sem permissão para ${acao}: nenhum registro foi alterado.`);
  }
}

const CHAVE_ETAPAS = 'regua-cobranca-etapas';
const CHAVE_HISTORICO = 'regua-cobranca-historico';

export function useEtapasRegua(empresaId: string | undefined, reguaIds: readonly string[]) {
  return useQuery({
    queryKey: [CHAVE_ETAPAS, empresaId, [...reguaIds].sort()],
    enabled: !!empresaId && reguaIds.length > 0,
    queryFn: async (): Promise<EtapaRegua[]> => {
      const { data, error } = await supabase
        .from('regua_cobranca_etapas')
        .select('id,regua_id,template_id,dias_offset,ordem,ativo')
        .in('regua_id', [...reguaIds])
        .order('ordem', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export interface DadosEtapa {
  template_id: string;
  dias_offset: number;
  ordem: number;
  ativo: boolean;
}

export function useCriarEtapaRegua() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (etapa: DadosEtapa & { regua_id: string }) => {
      const { data, error } = await supabase
        .from('regua_cobranca_etapas')
        .insert(etapa)
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'criar a etapa');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [CHAVE_ETAPAS] });
      toast.success('Etapa criada!');
    },
    onError: (e: Error) => toast.error(`Erro ao criar etapa: ${e.message}`),
  });
}

export function useAtualizarEtapaRegua() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dados }: { id: string } & Partial<DadosEtapa>) => {
      const { data, error } = await supabase
        .from('regua_cobranca_etapas')
        .update(dados)
        .eq('id', id)
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'alterar a etapa');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [CHAVE_ETAPAS] });
      toast.success('Etapa atualizada!');
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar etapa: ${e.message}`),
  });
}

export function useExcluirEtapaRegua() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { data, error } = await supabase
        .from('regua_cobranca_etapas')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      exigirLinhaAfetada(data, 'excluir a etapa');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [CHAVE_ETAPAS] });
      toast.success('Etapa excluída!');
    },
    onError: (e: Error) => toast.error(`Erro ao excluir etapa: ${e.message}`),
  });
}

/** Aplica as novas `ordem` (resultado de `reordenarEtapa`). */
export function useReordenarEtapasRegua() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (mudancas: readonly MudancaOrdem[]) => {
      for (const { id, ordem } of mudancas) {
        const { data, error } = await supabase
          .from('regua_cobranca_etapas')
          .update({ ordem })
          .eq('id', id)
          .select('id');
        if (error) throw error;
        exigirLinhaAfetada(data, 'reordenar a etapa');
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [CHAVE_ETAPAS] }),
    onError: (e: Error) => toast.error(`Erro ao reordenar: ${e.message}`),
  });
}

export interface ContaSimulacao {
  id: string;
  valor: number;
  data_vencimento: string;
  status: string | null;
  cliente_nome: string | null;
  cliente: { nome: string | null; email: string | null; telefone: string | null } | null;
}

/** Títulos em aberto da empresa (mesmos status que o executor cobra). */
export function useContasParaSimulacao(empresaId: string | undefined, habilitado: boolean) {
  return useQuery({
    queryKey: ['regua-cobranca-contas-simulacao', empresaId],
    enabled: !!empresaId && habilitado,
    queryFn: async (): Promise<ContaSimulacao[]> => {
      const { data, error } = await supabase
        .from('contas_receber')
        .select('id,valor,data_vencimento,status,cliente_nome,clientes(nome,email,telefone)')
        .eq('empresa_id', empresaId as string)
        .in('status', ['pendente', 'vencido', 'parcial', 'atrasado'])
        .order('data_vencimento', { ascending: true })
        .limit(100);
      if (error) throw error;
      return (data ?? []).map((c) => {
        const cliente = Array.isArray(c.clientes) ? c.clientes[0] : c.clientes;
        return {
          id: c.id,
          valor: Number(c.valor),
          data_vencimento: c.data_vencimento,
          status: c.status,
          cliente_nome: c.cliente_nome,
          cliente: cliente ?? null,
        };
      });
    },
  });
}

export interface EventoHistoricoRegua {
  id: string;
  conta_receber_id: string | null;
  evento: string | null;
  canal: string | null;
  destinatario: string | null;
  mensagem: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

/** Histórico das ações manuais da régua (eventos gravados por `registrar_evento_cobranca`). */
export function useHistoricoReguaEtapas(empresaId: string | undefined) {
  return useQuery({
    queryKey: [CHAVE_HISTORICO, empresaId],
    enabled: !!empresaId,
    queryFn: async (): Promise<EventoHistoricoRegua[]> => {
      const { data, error } = await supabase
        .from('historico_cobranca')
        .select('id,conta_receber_id,evento,canal,destinatario,mensagem,metadata,created_at')
        .eq('empresa_id', empresaId as string)
        .eq('evento', EVENTO_ETAPA_SIMULADA)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []).map((h) => ({
        ...h,
        metadata:
          h.metadata && typeof h.metadata === 'object' && !Array.isArray(h.metadata)
            ? (h.metadata as Record<string, unknown>)
            : null,
      }));
    },
  });
}

/**
 * "Disparar etapa agora" em SIMULAÇÃO: nada é enviado ao cliente; a ação fica
 * registrada no histórico da cobrança via RPC `registrar_evento_cobranca`.
 */
export function useSimularEtapaRegua() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (evento: EventoSimulacao) => {
      const { data, error } = await supabase.rpc('registrar_evento_cobranca', {
        p_conta_id: evento.contaId,
        p_evento: evento.evento,
        p_mensagem: evento.mensagem,
        p_canal: evento.canal,
        // O contrato do banco aceita o destinatário omitido, mas não `null` tipado.
        ...(evento.destinatario ? { p_destinatario: evento.destinatario } : {}),
        p_metadata: evento.metadata,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [CHAVE_HISTORICO] });
      toast.success('Simulação registrada no histórico. Nenhuma mensagem foi enviada.');
    },
    onError: (e: Error) => toast.error(`Erro ao registrar simulação: ${e.message}`),
  });
}
