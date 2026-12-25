// HOOK: Oportunidades de Elisão Fiscal

import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
  analisarOportunidadesElisao,
  type ContextoEmpresa,
  type RelatorioElisao,
  type RegimeAplicavel,
} from '@/lib/tributario/elisao';
import { toast } from 'sonner';
import { validarConsistenciaNcmCst } from '@/lib/tributario/validador-ncm-cst';
import { todayISOLocal } from '@/lib/formatters';

interface UseElisaoOptions {
  empresaId?: string;
  contexto?: Partial<ContextoEmpresa>;
}

export function useOportunidadesElisao({ empresaId, contexto }: UseElisaoOptions = {}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Catálogo de estratégias (referência)
  const { data: catalogo = [] } = useQuery({
    queryKey: ['estrategias-elisao-catalogo'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('estrategias_elisao_catalogo')
        .select('*')
        .eq('ativo', true)
        .order('codigo');
      if (error) throw error;
      return data || [];
    },
    staleTime: 10 * 60_000,
  });

  // Oportunidades já persistidas para essa empresa
  const { data: oportunidadesSalvas = [], isLoading } = useQuery({
    queryKey: ['oportunidades-elisao', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('oportunidades_elisao')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('economia_estimada', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaId,
    staleTime: 60_000,
  });

  // Histórico de faturamento + folha (alimentam o contexto)
  const { data: historicoFat = [] } = useQuery({
    queryKey: ['faturamento-mensal', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('faturamento_mensal')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('ano', { ascending: false })
        .order('mes', { ascending: false })
        .limit(12);
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaId,
  });

  const { data: historicoFolha = [] } = useQuery({
    queryKey: ['folha-pagamento', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('folha_pagamento')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('ano', { ascending: false })
        .order('mes', { ascending: false })
        .limit(12);
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaId,
  });

  // Monta contexto a partir do histórico + overrides do usuário
  const contextoCalculado: ContextoEmpresa = useMemo(() => {
    const rbt12 = historicoFat.reduce((acc, f) => acc + Number(f.receita_bruta || 0), 0);
    const folhaAnual = historicoFolha.reduce((acc, f) => acc + Number(f.total_folha || 0), 0);
    const receitaExp = historicoFat.reduce((acc, f) => acc + Number(f.receita_exportacao || 0), 0);

    return {
      empresa_id: empresaId ?? '',
      regime_atual: (contexto?.regime_atual ?? 'simples') as RegimeAplicavel,
      rbt12: contexto?.rbt12 ?? rbt12,
      faturamento_anual: contexto?.faturamento_anual ?? rbt12,
      receita_exportacao: contexto?.receita_exportacao ?? receitaExp,
      receita_importacao: contexto?.receita_importacao ?? 0,
      patrimonio_liquido: contexto?.patrimonio_liquido ?? 0,
      lucro_liquido: contexto?.lucro_liquido ?? 0,
      folha_total_anual: contexto?.folha_total_anual ?? folhaAnual,
      despesas_pd: contexto?.despesas_pd ?? 0,
      beneficio_icms_anual: contexto?.beneficio_icms_anual ?? 0,
      dividendos_pf_anual: contexto?.dividendos_pf_anual ?? 0,
      carga_tributaria_atual: contexto?.carga_tributaria_atual,
      cnae: contexto?.cnae,
    };
  }, [historicoFat, historicoFolha, empresaId, contexto]);

  // Análise em memória (sempre fresca)
  const relatorio: RelatorioElisao = useMemo(
    () => analisarOportunidadesElisao(contextoCalculado),
    [contextoCalculado]
  );

  // Persiste oportunidades aplicáveis na tabela oportunidades_elisao
  const persistirOportunidades = useMutation({
    mutationFn: async () => {
      if (!empresaId) throw new Error('Selecione uma empresa antes de salvar.');

      // Oportunidades anteriores em status "identificada" são substituídas, mas só
      // apagadas DEPOIS que a nova leva entra: não há transação entre as duas
      // chamadas, então apagar primeiro deixava a empresa sem histórico algum
      // quando o insert falhava (RLS, coluna, rede) — e o erro do delete nem era
      // verificado, de modo que a falha sumia e o fluxo seguia como se tivesse
      // limpado.
      const { data: anteriores, error: erroAnteriores } = await supabase
        .from('oportunidades_elisao')
        .select('id')
        .eq('empresa_id', empresaId)
        .eq('status', 'identificada');
      if (erroAnteriores) throw erroAnteriores;
      const idsAnteriores = (anteriores ?? []).map((linha) => linha.id);

      const aplicaveis = relatorio.oportunidades.filter((o) => o.aplicavel);

      const linhas = aplicaveis.map((o) => ({
        empresa_id: empresaId,
        titulo: o.nome,
        estrategia: o.estrategia,
        categoria: o.nome,
        aplicavel: o.aplicavel,
        economia_estimada: o.economia_estimada,
        base_legal: o.base_legal,
        risco: o.risco,
        observacoes: `${o.justificativa}\n\nPróximos passos:\n- ${o.proximos_passos.join('\n- ')}${o.observacoes ? `\n\nNota: ${o.observacoes}` : ''}`,
        status: 'identificada',
        data_identificacao: todayISOLocal(),
        created_by: user?.id ?? null,
      }));

      if (linhas.length > 0) {
        const { error } = await supabase.from('oportunidades_elisao').insert(linhas);
        if (error) throw error;
      }

      if (idsAnteriores.length > 0) {
        // O status volta a ser revalidado no delete: entre a leitura dos ids e
        // esta chamada outra pessoa pode ter aprovado uma das oportunidades
        // (seletor do HistoricoTab -> atualizarStatus), e apagar por id apenas
        // levaria embora um registro que já saiu de "identificada".
        const { error } = await supabase
          .from('oportunidades_elisao')
          .delete()
          .eq('status', 'identificada')
          .in('id', idsAnteriores);
        if (error) throw error;
      }

      return aplicaveis.length;
    },
    onSuccess: (count) => {
      toast.success(`${count} oportunidade(s) salva(s) no histórico da empresa`);
      queryClient.invalidateQueries({ queryKey: ['oportunidades-elisao', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const atualizarStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from('oportunidades_elisao').update({ status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Status atualizado');
      queryClient.invalidateQueries({ queryKey: ['oportunidades-elisao', empresaId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    catalogo,
    contextoCalculado,
    relatorio,
    oportunidadesSalvas,
    isLoading,
    persistirOportunidades,
    atualizarStatus,
    temHistoricoSuficiente: historicoFat.length >= 12,

    // Alertas automáticos
    alertas:
      useQuery({
        queryKey: ['elisao-alertas', empresaId],
        queryFn: async () => {
          if (!empresaId) return [];
          const { data, error } = await supabase
            .from('elisao_alertas')
            .select('*')
            .eq('empresa_id', empresaId)
            .order('created_at', { ascending: false });
          if (error) throw error;
          return data || [];
        },
        enabled: !!empresaId,
      }).data || [],

    // Créditos para Auditoria
    creditosAuditoria:
      useQuery({
        queryKey: ['elisao-creditos-auditoria', empresaId],
        queryFn: async () => {
          if (!empresaId) return [];
          const { data, error } = await supabase
            .from('elisao_creditos_auditoria')
            .select('*, nota:notas_fiscais_ocr(*), regra:elisao_regras_creditos(*)')
            .eq('empresa_id', empresaId)
            .order('created_at', { ascending: false });
          if (error) throw error;

          // Auto-validação de consistência
          return (data || []).map((c) => {
            if (c.score_confianca === null || c.score_confianca === 100) {
              const v = validarConsistenciaNcmCst(c.ncm ?? '', c.cst_csosn ?? '');
              return {
                ...c,
                score_confianca: v.score,
                divergencias_detectadas: [
                  ...(Array.isArray(c.divergencias_detectadas) ? c.divergencias_detectadas : []),
                  ...v.divergencias.map((d) => ({
                    codigo: d.codigo,
                    campo: d.campo,
                    mensagem: d.mensagem,
                  })),
                ],
              };
            }
            return c;
          });
        },
        enabled: !!empresaId,
      }).data || [],

    // Tarefas Acionáveis (Bitrix Sync)
    tarefasAcionaveis:
      useQuery({
        queryKey: ['elisao-tarefas-acionaveis', empresaId],
        queryFn: async () => {
          if (!empresaId) return [];
          const { data, error } = await supabase
            .from('elisao_tarefas_acionaveis')
            .select('*')
            .eq('empresa_id', empresaId)
            .order('created_at', { ascending: false });
          if (error) throw error;
          return data || [];
        },
        enabled: !!empresaId,
      }).data || [],

    // Fatos correspondentes no Registro Operacional nativo (o antigo
    // `bitrix_task_id` deixou de ser escrito; o vínculo é `origem_id`).
    registrosElisao:
      useQuery({
        queryKey: ['elisao-registros-operacionais', empresaId],
        queryFn: async () => {
          if (!empresaId) return [];
          const { data, error } = await supabase
            .from('registro_operacional')
            .select('id, origem_id, status, atualizado_em')
            .eq('empresa_id', empresaId)
            .eq('tipo', 'elisao.tarefa');
          if (error) throw error;
          return data || [];
        },
        enabled: !!empresaId,
      }).data || [],

    // Mutações para Aprovação e Sincronização
    decidirCredito: useMutation({
      mutationFn: async ({
        id,
        status,
        motivo,
      }: {
        id: string;
        status: 'aprovado' | 'rejeitado';
        motivo?: string;
      }) => {
        const { error } = await supabase
          .from('elisao_creditos_auditoria')
          .update({
            status_aprovacao: status,
            motivo_rejeicao: motivo,
            aprovador_id: user?.id,
            data_aprovacao: new Date().toISOString(),
          })
          .eq('id', id);
        if (error) throw error;

        if (status === 'aprovado') {
          // Busca dados do crédito para criar a tarefa
          const { data: credito, error: erroCredito } = await supabase
            .from('elisao_creditos_auditoria')
            .select('*')
            .eq('id', id)
            .single();
          if (erroCredito) throw erroCredito;

          if (credito) {
            // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
            await supabase.from('elisao_tarefas_acionaveis').insert({
              empresa_id: credito.empresa_id,
              titulo: `Recuperação de Crédito - NCM ${credito.ncm}`,
              descricao: `Recuperação de crédito aprovada na auditoria.\nMetodologia: ${credito.metodologia_aplicada}\nNCM: ${credito.ncm}`,
              valor_envolvido: credito.valor_credito_calculado,
              tipo_oportunidade: 'credito_tributario',
              status: 'pendente',
            });
          }
        }
      },
      onSuccess: () => {
        toast.success('Decisão registrada e tarefa criada se aprovado');
        queryClient.invalidateQueries({ queryKey: ['elisao-creditos-auditoria', empresaId] });
        queryClient.invalidateQueries({ queryKey: ['elisao-tarefas-acionaveis', empresaId] });
      },
      onError: (e: Error) => toast.error(e.message),
    }),

<<<<<<< HEAD
    // RB-023: a tarefa de recuperacao fiscal vira Tarefa no modulo de tarefas.
    registrarTarefa: useMutation({
      mutationFn: async (tarefaId: string) => {
        const { data, error } = await supabase.functions.invoke('sincronizar-elisao-tarefa', {
          body: { tarefaId },
        });
        if (error) throw error;
        return data as { success?: boolean; taskId?: string; action?: string };
      },
      onSuccess: (data) => {
        toast.success(
          data?.action === 'created' ? 'Tarefa criada no modulo de tarefas' : 'Tarefa atualizada'
        );
=======
    // Registro Operacional nativo (substitui o sync da tarefa no Bitrix24).
    // Nome preservado: `sincronizarBitrix` é o contrato de AcoesTab/OportunidadesElisao.
    sincronizarBitrix: useMutation({
      mutationFn: async (tarefaId: string) => {
        const { data: tarefa, error: erroTarefa } = await supabase
          .from('elisao_tarefas_acionaveis')
          .select(
            'id, empresa_id, titulo, descricao, tipo, tipo_oportunidade, status, valor_envolvido, economia_associada, prazo, data_vencimento, checklist'
          )
          .eq('id', tarefaId)
          .maybeSingle();
        if (erroTarefa) throw erroTarefa;
        if (!tarefa) throw new Error('Tarefa não encontrada');

        const statusFato =
          tarefa.status === 'concluida'
            ? 'concluido'
            : tarefa.status === 'cancelada'
              ? 'cancelado'
              : tarefa.status === 'em_andamento'
                ? 'em_andamento'
                : 'aberto';

        const valor =
          tarefa.economia_associada && tarefa.economia_associada !== 0
            ? tarefa.economia_associada
            : (tarefa.valor_envolvido ?? null);

        const { data, error } = await supabase.functions.invoke('registro-operacional', {
          body: {
            tipo: 'elisao.tarefa',
            empresaId: tarefa.empresa_id,
            titulo: tarefa.titulo,
            resumo: tarefa.descricao ?? null,
            status: statusFato,
            origemTabela: 'elisao_tarefas_acionaveis',
            origemId: tarefa.id,
            valor,
            dados: {
              tipo_oportunidade: tarefa.tipo_oportunidade,
              checklist: tarefa.checklist ?? [],
              prazo: tarefa.prazo,
              data_vencimento: tarefa.data_vencimento,
              status_origem: tarefa.status,
              tipo_origem: tarefa.tipo,
            },
          },
        });
        if (error) throw error;
        if (!(data as { success?: boolean } | null)?.success)
          throw new Error('Falha ao registrar a tarefa');
        return data;
      },
      onSuccess: () => {
        toast.success('Tarefa registrada no Registro Operacional');
>>>>>>> 33e59ea32 (feat(bitrix24): substitui o Bitrix24 por registro operacional nativo)
        queryClient.invalidateQueries({ queryKey: ['elisao-tarefas-acionaveis', empresaId] });
        queryClient.invalidateQueries({
          queryKey: ['elisao-registros-operacionais', empresaId],
        });
      },
      onError: (e: Error) => toast.error(e.message),
    }),
  };
}
