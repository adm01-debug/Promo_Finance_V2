// HOOK: ALERTAS TRIBUTÁRIOS EM TEMPO REAL
// Monitoramento de prazos e compliance

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format, differenceInDays, parseISO } from 'date-fns';
import { idsDoEscopo, type EscopoEmpresas } from '@/lib/escopoEmpresa';
import { parseDateOnly } from '@/lib/formatters';

export type TipoAlerta =
  | 'vencimento_apuracao'
  | 'vencimento_darf'
  | 'vencimento_obrigacao'
  | 'prazo_credito'
  | 'limite_compensacao'
  | 'pendencia_conciliacao'
  | 'inconsistencia_fiscal'
  | 'atualizacao_legislacao'
  | 'split_payment'
  | 'retencao_pendente'
  | 'nfe_rejeitada'
  | 'saldo_negativo';

export type PrioridadeAlerta = 'baixa' | 'media' | 'alta' | 'critica';

export interface AlertaTributario {
  id: string;
  empresa_id?: string;
  user_id?: string;
  tipo: TipoAlerta;
  titulo: string;
  mensagem: string;
  prioridade: PrioridadeAlerta;
  data_vencimento?: string;
  data_lembrete?: string;
  entidade_tipo?: string;
  entidade_id?: string;
  competencia?: string;
  lido: boolean;
  resolvido: boolean;
  resolvido_em?: string;
  resolvido_por?: string;
  acao_url?: string;
  acao_label?: string;
  created_at: string;
}

// Ícones e cores por tipo
export const ALERTA_CONFIG: Record<
  TipoAlerta,
  {
    icone: string;
    cor: string;
    label: string;
  }
> = {
  vencimento_apuracao: { icone: 'Calculator', cor: 'blue', label: 'Apuração' },
  vencimento_darf: { icone: 'FileText', cor: 'red', label: 'DARF' },
  vencimento_obrigacao: { icone: 'FileCheck', cor: 'orange', label: 'Obrigação' },
  prazo_credito: { icone: 'Clock', cor: 'yellow', label: 'Crédito' },
  limite_compensacao: { icone: 'Scale', cor: 'purple', label: 'Compensação' },
  pendencia_conciliacao: { icone: 'ArrowLeftRight', cor: 'amber', label: 'Conciliação' },
  inconsistencia_fiscal: { icone: 'AlertTriangle', cor: 'red', label: 'Inconsistência' },
  atualizacao_legislacao: { icone: 'BookOpen', cor: 'green', label: 'Legislação' },
  split_payment: { icone: 'CreditCard', cor: 'indigo', label: 'Split Payment' },
  retencao_pendente: { icone: 'Receipt', cor: 'orange', label: 'Retenção' },
  nfe_rejeitada: { icone: 'FileX', cor: 'red', label: 'NF-e Rejeitada' },
  saldo_negativo: { icone: 'TrendingDown', cor: 'red', label: 'Saldo Negativo' },
};

/**
 * `empresaId`: uma empresa, ou a lista de empresas da visão "Todas"
 * (DashboardReformaTributaria). Sem empresa, nenhuma requisição (E-051).
 */
export function useAlertasTributarios(empresaId?: EscopoEmpresas) {
  const queryClient = useQueryClient();
  const [alertasRealtime, setAlertasRealtime] = useState<AlertaTributario[]>([]);
  const ids = idsDoEscopo(empresaId);
  // Chave estável do escopo: o canal realtime é refeito quando o escopo muda.
  const idsKey = ids.join(',');

  // Buscar alertas do banco
  const {
    data: alertas = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['alertas-tributarios', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      if (ids.length === 0) throw new Error('Empresa não selecionada');
      const { data, error } = await supabase
        .from('alertas_tributarios')
        .select('*')
        .eq('resolvido', false)
        .in('empresa_id', ids)
        .order('prioridade', { ascending: false })
        .order('data_vencimento', { ascending: true });

      if (error) throw error;
      return (data || []) as AlertaTributario[];
    },
  });

  // Configurar listener realtime. Sem escopo, nenhum canal (E-051); com
  // escopo, eventos de empresa fora dele são ignorados (sem toast nem lista).
  useEffect(() => {
    if (!idsKey) return;
    const escopo = new Set(idsKey.split(','));
    const channel = supabase
      .channel(`alertas-tributarios-realtime-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'alertas_tributarios',
        },
        (payload) => {
          const novoAlerta = payload.new as AlertaTributario;
          if (!novoAlerta.empresa_id || !escopo.has(novoAlerta.empresa_id)) return;

          // Notificar usuário
          toast[novoAlerta.prioridade === 'critica' ? 'error' : 'warning'](novoAlerta.titulo, {
            description: novoAlerta.mensagem,
          });

          // Atualizar lista
          setAlertasRealtime((prev) => [novoAlerta, ...prev]);
          queryClient.invalidateQueries({ queryKey: ['alertas-tributarios'] });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'alertas_tributarios',
        },
        (payload) => {
          // O cron escala o alerta com UPDATE. Sem mesclar aqui, a copia do
          // INSERT guardada em alertasRealtime continuava vencendo na lista e o
          // cartao (e os contadores) mostravam a prioridade antiga.
          const atualizado = payload.new as AlertaTributario;
          setAlertasRealtime((prev) =>
            prev.map((alerta) =>
              alerta.id === atualizado.id ? { ...alerta, ...atualizado } : alerta
            )
          );
          queryClient.invalidateQueries({ queryKey: ['alertas-tributarios'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, idsKey]);

  // Criar alerta
  const criarAlerta = useMutation({
    mutationFn: async (
      alerta: Omit<AlertaTributario, 'id' | 'created_at' | 'lido' | 'resolvido'>
    ) => {
      const { data, error } = await supabase
        .from('alertas_tributarios')
        // user_id ausente fica com o DEFAULT auth.uid() da coluna.
        .insert({
          empresa_id: alerta.empresa_id,
          user_id: alerta.user_id,
          tipo: alerta.tipo,
          titulo: alerta.titulo,
          mensagem: alerta.mensagem,
          prioridade: alerta.prioridade,
          data_vencimento: alerta.data_vencimento,
          data_lembrete: alerta.data_lembrete,
          entidade_tipo: alerta.entidade_tipo,
          entidade_id: alerta.entidade_id,
          competencia: alerta.competencia,
          acao_url: alerta.acao_url,
          acao_label: alerta.acao_label,
          lido: false,
          resolvido: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alertas-tributarios'] });
    },
  });

  // Marcar como lido
  const marcarLido = useMutation({
    mutationFn: async (alertaId: string) => {
      const { error } = await supabase
        .from('alertas_tributarios')
        .update({ lido: true })
        .eq('id', alertaId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alertas-tributarios'] });
    },
  });

  // Resolver alerta
  const resolverAlerta = useMutation({
    mutationFn: async ({ alertaId, userId }: { alertaId: string; userId?: string }) => {
      const resolvidoPor = userId ?? (await supabase.auth.getUser()).data.user?.id ?? null;
      const { error } = await supabase
        .from('alertas_tributarios')
        .update({
          resolvido: true,
          resolvido_em: new Date().toISOString(),
          resolvido_por: resolvidoPor,
        })
        .eq('id', alertaId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alertas-tributarios'] });
      toast.success('Alerta resolvido');
    },
  });

  // Gerar alertas automáticos baseado em dados do sistema
  const gerarAlertasAutomaticos = useCallback(
    async (empresaId: string) => {
      const hoje = new Date();
      const alertasParaCriar: Omit<AlertaTributario, 'id' | 'created_at' | 'lido' | 'resolvido'>[] =
        [];

      // Verificar DARFs pendentes
      const { data: darfsPendentes, error: erroDarfsPendentes } = await supabase
        .from('darfs')
        .select('id, data_vencimento, codigo_receita, descricao_receita, valor_total')
        .eq('empresa_id', empresaId)
        .eq('status', 'gerado');
      if (erroDarfsPendentes) throw erroDarfsPendentes;

      darfsPendentes?.forEach((darf) => {
        if (!darf.data_vencimento) return;
        const diasParaVencer = differenceInDays(parseISO(darf.data_vencimento), hoje);

        if (diasParaVencer <= 3 && diasParaVencer >= 0) {
          alertasParaCriar.push({
            empresa_id: empresaId,
            tipo: 'vencimento_darf',
            titulo: `DARF ${darf.codigo_receita} vence em ${diasParaVencer} dias`,
            mensagem: `DARF de ${darf.descricao_receita} no valor de R$ ${(darf.valor_total ?? 0).toFixed(2)} vence em ${format(parseISO(darf.data_vencimento), 'dd/MM/yyyy')}`,
            prioridade: diasParaVencer === 0 ? 'critica' : diasParaVencer === 1 ? 'alta' : 'media',
            data_vencimento: darf.data_vencimento,
            entidade_tipo: 'darf',
            entidade_id: darf.id,
            acao_url: '/reforma-tributaria?tab=retencoes',
            acao_label: 'Ver DARF',
          });
        }
      });

      // Verificar retenções pendentes
      const { data: retencoesPendentes, error: erroRetencoesPendentes } = await supabase.rpc(
        'get_retencoes_pendentes_count',
        {
          p_empresa_id: empresaId,
        }
      );
      if (erroRetencoesPendentes) throw erroRetencoesPendentes;
      const countRetencoes = (retencoesPendentes as number) || 0;

      if (countRetencoes > 5) {
        alertasParaCriar.push({
          empresa_id: empresaId,
          tipo: 'retencao_pendente',
          titulo: `${countRetencoes} retenções aguardando DARF`,
          mensagem: `Existem ${countRetencoes} retenções pendentes sem DARF gerado. Consolide e gere os DARFs.`,
          prioridade: 'media',
          acao_url: '/reforma-tributaria?tab=retencoes',
          acao_label: 'Gerenciar Retenções',
        });
      }

      // Verificar créditos próximos de expirar
      const { data: creditos, error: erroCreditos } = await supabase
        .from('creditos_tributarios')
        .select('id, data_origem, saldo_disponivel, tipo_tributo, competencia_origem')
        .eq('empresa_id', empresaId)
        .eq('status', 'disponivel');
      if (erroCreditos) throw erroCreditos;

      // Créditos com mais de 5 anos podem expirar
      creditos?.forEach((credito) => {
        const dataOrigem = parseISO(credito.data_origem);
        const diasDesdeOrigem = differenceInDays(hoje, dataOrigem);
        const diasParaExpirar = 5 * 365 - diasDesdeOrigem; // 5 anos para expirar

        if (diasParaExpirar <= 90 && diasParaExpirar > 0) {
          alertasParaCriar.push({
            empresa_id: empresaId,
            tipo: 'prazo_credito',
            titulo: `Crédito ${credito.tipo_tributo} expira em ${diasParaExpirar} dias`,
            mensagem: `Crédito tributário de R$ ${credito.saldo_disponivel?.toFixed(2)} está próximo de expirar. Utilize antes do vencimento.`,
            prioridade: diasParaExpirar <= 30 ? 'alta' : 'media',
            entidade_tipo: 'credito',
            entidade_id: credito.id,
            competencia: credito.competencia_origem ?? undefined,
            acao_url: '/reforma-tributaria?tab=creditos',
            acao_label: 'Ver Créditos',
          });
        }
      });

      // Criar alertas em batch
      if (alertasParaCriar.length > 0) {
        for (const alerta of alertasParaCriar) {
          await criarAlerta.mutateAsync(alerta);
        }
      }

      return alertasParaCriar.length;
    },
    [criarAlerta]
  );

  // Contadores
  const naoLidos = alertas.filter((a) => !a.lido).length;
  const criticos = alertas.filter((a) => a.prioridade === 'critica').length;
  const porTipo = alertas.reduce(
    (acc, a) => {
      acc[a.tipo] = (acc[a.tipo] || 0) + 1;
      return acc;
    },
    {} as Record<TipoAlerta, number>
  );

  // Próximos vencimentos
  const proximosVencimentos = alertas
    .filter((a) => a.data_vencimento)
    .sort(
      (a, b) =>
        parseDateOnly(a.data_vencimento!).getTime() - parseDateOnly(b.data_vencimento!).getTime()
    )
    .slice(0, 5);

  // Alertas realtime de um escopo anterior não entram no escopo atual.
  const realtimeNoEscopo = alertasRealtime.filter(
    (r) => !!r.empresa_id && ids.includes(r.empresa_id)
  );

  return {
    alertas: [
      ...realtimeNoEscopo,
      ...alertas.filter((a) => !realtimeNoEscopo.find((r) => r.id === a.id)),
    ],
    isLoading,
    naoLidos,
    criticos,
    porTipo,
    proximosVencimentos,
    criarAlerta,
    marcarLido,
    resolverAlerta,
    gerarAlertasAutomaticos,
    refetch,
    ALERTA_CONFIG,
  };
}

export default useAlertasTributarios;
