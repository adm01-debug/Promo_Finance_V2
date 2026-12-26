import { useState, useCallback, useMemo, useEffect } from 'react';
import { useDebounce } from '@/hooks/useOptimizedQueries';
import { useGlobalFinancialFilter } from '@/hooks/useGlobalFinancialFilter';
import { useQueryClient } from '@tanstack/react-query';
import { useConciliacao } from '@/hooks/useConciliacao';
import { SESSOES_CONCILIACAO_KEY, executarLoteComSessao } from '@/hooks/useSessoesConciliacao';
import { supabase } from '@/integrations/supabase/client';
import { ExtratoOFX, TransacaoOFX } from '@/lib/ofx-parser';
import { encontrarTodosMatches, calcularEstatisticasMatch } from '@/lib/transaction-matcher';
import { type ImportReport } from '@/components/conciliacao/RelatorioImportacaoDialog';
import { toast } from 'sonner';
import {
  montarLancamentosSistema,
  buscarConfigConciliacao,
  persistirExtratoImportado,
  aplicarConciliacoesAutomaticas,
  filtrarTransacoes,
  montarExportData,
} from '@/lib/conciliacao-page-helpers';

import type { TransacaoExtrato } from './conciliacaoPage.types';
import {
  useContaBancariaSelecionada,
  useDadosConciliacaoDaEmpresa,
  useFiltrosConciliacaoPersistidos,
  useTransacoesBancariasSelecionadas,
} from './useConciliacaoPageState';
import { useConciliacaoIgnorarActions } from './useConciliacaoIgnorarActions';

export function useConciliacaoPage() {
  // N-022: filtros da URL/localStorage escopados pela empresa do filtro global.
  const { currentBankAccountId, currentEmpresaId: empresaDoFiltro } = useGlobalFinancialFilter();
  const [mainTab, setMainTab] = useState('conciliacao');
  const [statusTab, setStatusTab] = useState('pendentes');
  const [selectedBanco, setSelectedBanco] = useContaBancariaSelecionada(currentBankAccountId);

  const [searchTerm, setSearchTerm] = useState('');
  const [showSugestoesFila, setShowSugestoesFila] = useState(false);
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showManualDialog, setShowManualDialog] = useState(false);
  const [showSplitDialog, setShowSplitDialog] = useState(false);
  const [selectedTransacaoManual, setSelectedTransacaoManual] = useState<TransacaoExtrato | null>(
    null
  );
  const [selectedTransacaoSplit, setSelectedTransacaoSplit] = useState<TransacaoExtrato | null>(
    null
  );
  const { transacoes, setTransacoes, ...query } = useTransacoesBancariasSelecionadas(selectedBanco);
  const [extratoImportado, setExtratoImportado] = useState<ExtratoOFX | null>(null);
  const [transacoesImportadas, setTransacoesImportadas] = useState<TransacaoOFX[]>([]);
  const [filters, setFilters] = useFiltrosConciliacaoPersistidos(empresaDoFiltro);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [isProcessingImport, setIsProcessingImport] = useState(false);

  // Só a empresa ativa (E-052) — ver useDadosConciliacaoDaEmpresa.
  const { currentEmpresaId, contasBancarias, contasPagar, contasReceber, consultasBase } =
    useDadosConciliacaoDaEmpresa();
  // Sem contas bancárias ou sem os lançamentos a casar, a fila apareceria
  // vazia: a falha delas conta como falha da lista.
  const consultasComFalha = [query, ...consultasBase].filter((q) => q.error);
  const transacoesQuery = {
    ...query,
    isError: consultasComFalha.length > 0,
    refetch: () => {
      consultasBase.filter((q) => q.error).forEach((q) => void q.refetch());
      return query.refetch();
    },
  };
  const { confirmarConciliacao, salvarExtratoBanco, desfazerConciliacao } = useConciliacao();
  const queryClient = useQueryClient();

  const lancamentosSistema = useMemo(
    () =>
      montarLancamentosSistema(
        (contasPagar ?? []).map((cp) => ({
          id: cp.id ?? '',
          descricao: cp.descricao ?? '',
          valor: cp.valor ?? 0,
          valor_pago: cp.valor_pago,
          data_vencimento: cp.data_vencimento ?? '',
          fornecedor_nome: cp.fornecedor_nome ?? '',
          status: cp.status ?? '',
          numero_documento: cp.numero_documento,
          fornecedor_razao_social: cp.fornecedor_razao_social,
          fornecedor_nome_fantasia: cp.fornecedor_nome_fantasia,
          centro_custo_nome: cp.centro_custo_nome,
        })),
        (contasReceber ?? []).map((cr) => ({
          id: cr.id ?? '',
          descricao: cr.descricao ?? '',
          valor: cr.valor ?? 0,
          valor_recebido: cr.valor_recebido,
          data_vencimento: cr.data_vencimento ?? '',
          cliente_nome: cr.cliente_nome ?? '',
          status: cr.status ?? '',
          numero_documento: cr.numero_documento,
          cliente_razao_social: cr.cliente_razao_social,
          cliente_nome_fantasia: cr.cliente_nome_fantasia,
          centro_custo_nome: cr.centro_custo_nome,
        }))
      ),
    [contasPagar, contasReceber]
  );

  const handleConciliarManual = useCallback(
    (transacaoId: string) => {
      const transacao = transacoes.find((t) => t.id === transacaoId);
      if (transacao) {
        setSelectedTransacaoManual(transacao);
        setShowManualDialog(true);
      }
    },
    [transacoes]
  );

  const handleImportSuccess = useCallback(
    async (extrato: ExtratoOFX) => {
      setIsProcessingImport(true);

      // Validação de Saldo e Auditoria (Melhorado)
      if (extrato.conta.saldoFinal !== undefined) {
        const saldoCalculado =
          (extrato.conta.saldoInicial || 0) +
          extrato.transacoes.reduce((acc, t) => acc + t.valor, 0);
        if (Math.abs(saldoCalculado - extrato.conta.saldoFinal) > 0.01) {
          toast.warning('Divergência de Saldo Detectada', {
            description: `O saldo final do arquivo (R$ ${extrato.conta.saldoFinal.toFixed(2)}) não bate com o calculado (R$ ${saldoCalculado.toFixed(2)}).`,
          });

          // Registrar divergência no banco para o painel de auditoria
          if (selectedBanco) {
            const { data: userData } = await supabase.auth.getUser();
            // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
            await supabase.from('divergencias_conciliacao').insert({
              conta_bancaria_id: selectedBanco,
              tipo_divergencia: 'saldo_final',
              descricao: `Divergência no extrato ${extrato.nomeArquivo} (Saldo OFX: ${extrato.conta.saldoFinal} vs Calculado: ${saldoCalculado})`,
              valor_divergencia: extrato.conta.saldoFinal - saldoCalculado,
              recomendacao: 'Revisar lançamentos faltantes no período ou saldo inicial informado.',
              resolvido_por: userData.user?.id,
            });

            // Adicionar alerta automático no sistema
            // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
            await supabase.from('alertas').insert({
              empresa_id: contasBancarias?.find((c) => c.id === selectedBanco)?.empresa_id,
              tipo: 'divergencia_conciliacao',
              prioridade: 'critica',
              titulo: 'Divergência de Saldo Bancário',
              mensagem: `O saldo final do extrato ${extrato.nomeArquivo} (R$ ${extrato.conta.saldoFinal.toFixed(2)}) não confere com o cálculo dos lançamentos. Diferença de R$ ${(extrato.conta.saldoFinal - saldoCalculado).toFixed(2)}.`,
              // status: DEFAULT 'pendente' da coluna; nome do arquivo já vai na mensagem.
              metadata: {
                conta_bancaria_id: selectedBanco,
                saldo_ofx: extrato.conta.saldoFinal,
                saldo_calculado: saldoCalculado,
              },
            });
          }
        }
      }

      const novasTransacoes = extrato.transacoes.map((t: TransacaoOFX): TransacaoExtrato => ({
        id: t.id,
        data: t.data,
        descricao: t.descricao,
        valor: t.valor,
        tipo: t.tipo,
        conciliada: false,
      }));

      // `totalSalvas` só pode afirmar o que a persistência confirmou: antes
      // partia do total do arquivo, então gravação que falhava (ou importação
      // sem conta bancária) ainda anunciava tudo como salvo.
      // Sem registro de cabeçalho do arquivo — `extratos_importacoes` não
      // existe em produção e `extratos_bancarios_importados` é VIEW.
      const { saved: savedCount, duplicates: duplicateCount } = await persistirExtratoImportado({
        salvar: salvarExtratoBanco.mutateAsync,
        extrato,
        contaBancariaId: selectedBanco,
      });

      const matches = encontrarTodosMatches(extrato.transacoes, lancamentosSistema);
      const estatisticas = calcularEstatisticasMatch(extrato.transacoes, matches);

      // Buscar configurações da conta
      const config = await buscarConfigConciliacao(selectedBanco, currentEmpresaId);

      // Sessão do lote (sessoes_conciliacao): só quando o aceite automático vai
      // rodar; abrir/fechar a sessão é acessório e nunca altera o resultado.
      const { autoConciliadas, valorAutoConciliado, matchesAlta, idsPersistidos } =
        await executarLoteComSessao({
          sessao:
            config.aceite_automatico && selectedBanco && currentEmpresaId
              ? {
                  empresaId: currentEmpresaId,
                  contaBancariaId: selectedBanco,
                  datas: extrato.transacoes.map((t) => t.data),
                }
              : null,
          executar: () =>
            aplicarConciliacoesAutomaticas({
              transacoes: extrato.transacoes,
              matches,
              config,
              novasTransacoes,
              confirmarConciliacao,
              selectedBanco,
              onResolverManual: handleConciliarManual,
            }),
          totalDe: (r) => r.autoConciliadas,
          aoFechar: () => queryClient.invalidateQueries({ queryKey: [SESSOES_CONCILIACAO_KEY] }),
        });

      setTransacoes((prev) => [...novasTransacoes, ...prev]);
      // Só sai da fila de revisão quem realmente persistiu (aceite automático
      // confirmado no banco); match alta que falhou permanece pendente.
      setTransacoesImportadas((prev) => [
        ...extrato.transacoes.filter((t) => {
          const s = matches.get(t.id);
          if (s && s.length > 0 && s[0].confianca === 'alta') {
            return !idsPersistidos.includes(t.id);
          }
          return true;
        }),
        ...prev,
      ]);
      setExtratoImportado(extrato);

      const pendentesRevisao = extrato.transacoes.length - autoConciliadas - duplicateCount;
      const valorPendente = extrato.transacoes
        .filter((t) => {
          const s = matches.get(t.id);
          if (s && s.length > 0 && s[0].confianca === 'alta') {
            return !idsPersistidos.includes(t.id);
          }
          return true;
        })
        .reduce((sum, t) => sum + Math.abs(t.valor), 0);

      setImportReport({
        totalImportadas: extrato.transacoes.length,
        totalSalvas: savedCount,
        totalDuplicadas: duplicateCount,
        autoConciliadas,
        pendentesRevisao: Math.max(0, pendentesRevisao),
        valorAutoConciliado,
        valorPendente,
        estatisticas,
        matchesAlta,
      });
      setShowReportDialog(true);
      setIsProcessingImport(false);
      // O diálogo de importação só marca como enviado o que entrou (N-131).
      return { saved: savedCount, duplicates: duplicateCount };
    },
    [
      selectedBanco,
      currentEmpresaId,
      lancamentosSistema,
      salvarExtratoBanco,
      confirmarConciliacao,
      contasBancarias,
      handleConciliarManual,
      queryClient,
    ]
  );

  const handleConfirmarMatch = useCallback(
    async (transacaoId: string, lancamentoId: string, tipo: 'pagar' | 'receber') => {
      // Invariante de integridade: só atualiza estado local se a persistência confirmar.
      // Se a mutação falhar, mantém a transação em `transacoesImportadas` para nova tentativa.
      try {
        await confirmarConciliacao.mutateAsync({
          transacaoId,
          contaPagarId: tipo === 'pagar' ? lancamentoId : undefined,
          contaReceberId: tipo === 'receber' ? lancamentoId : undefined,
        });
        setTransacoesImportadas((prev) => prev.filter((t) => t.id !== transacaoId));
      } catch {
        // Toast já é exibido pelo onError da mutation em useConciliacao; não corrompemos o estado local.
      }
    },
    [confirmarConciliacao]
  );

  const handleRejeitarMatch = useCallback((transacaoId: string, _lancamentoId: string) => {
    setTransacoesImportadas((prev) => prev.filter((t) => t.id !== transacaoId));
    toast.info('Sugestão rejeitada — feedback registrado');
  }, []);

  const handleConciliarSplit = useCallback(
    (transacaoId: string) => {
      const transacao = transacoes.find((t) => t.id === transacaoId);
      if (transacao) {
        setSelectedTransacaoSplit(transacao);
        setShowSplitDialog(true);
      }
    },
    [transacoes]
  );

  // Callback `onSuccess` do ConciliacaoManualDialog: o diálogo JÁ persistiu a
  // conciliação (confirmarConciliacao.mutateAsync, com ajusteCentavos) e só
  // chama isto depois do sucesso. Confirmar de novo aqui gravava a mesma
  // conciliação duas vezes (sem o ajuste de centavos) e repetia toast/confete.
  // Por isso só atualiza o estado local.
  const handleManualSuccess = useCallback(
    (transacaoId: string, _lancamentoId: string, _tipo: 'pagar' | 'receber') => {
      setTransacoesImportadas((prev) => prev.filter((t) => t.id !== transacaoId));
    },
    []
  );

  const handleConciliar = useCallback((transacao: TransacaoExtrato) => {
    if (transacao.conciliada) {
      toast.warning('Esta transação já foi conciliada. Desfaça a conciliação primeiro.');
      return;
    }
    setSelectedTransacaoManual(transacao);
    setShowManualDialog(true);
  }, []);

  const {
    ignorarDialogOpen,
    setIgnorarDialogOpen,
    isIgnorando,
    handleIgnorar,
    confirmarIgnorar,
    bulkIgnorarDialogOpen,
    setBulkIgnorarDialogOpen,
    isBulkIgnorando,
    handleBulkIgnorar,
    confirmarBulkIgnorar,
  } = useConciliacaoIgnorarActions({ setTransacoes, selectedIds, setSelectedIds });

  const handleDesfazerConciliacao = useCallback(
    async (transacaoId: string) => {
      try {
        await desfazerConciliacao.mutateAsync(transacaoId);
      } catch {
        /* toast already handled */
      }
    },
    [desfazerConciliacao]
  );

  const handleBulkConciliar = useCallback(() => {
    if (selectedIds.size === 0) return;

    // Uma conciliação exige um lançamento de pagar ou receber. Marcar itens
    // selecionados sem esse vínculo só alterava a memória e criava um falso
    // positivo visual; o operador deve abrir a conciliação de cada item.
    toast.warning('Selecione o lançamento de cada transação para confirmar a conciliação.');
  }, [selectedIds.size]);

  const handleSplitSuccess = useCallback((transacaoId: string) => {
    setTransacoesImportadas((prev) => prev.filter((t) => t.id !== transacaoId));
  }, []);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const pendingIds = filteredTransacoes.filter((t) => !t.conciliada).map((t) => t.id);
    setSelectedIds((prev) => (prev.size === pendingIds.length ? new Set() : new Set(pendingIds)));
  };

  // KPIs
  const totalTransacoes = transacoes.length;
  const conciliadas = transacoes.filter((t) => t.conciliada).length;
  const pendentes = transacoes.filter((t) => !t.conciliada).length;
  const percentualConciliado = totalTransacoes > 0 ? (conciliadas / totalTransacoes) * 100 : 0;

  const filteredTransacoes = useMemo(
    () => filtrarTransacoes({ transacoes, search: debouncedSearch, statusTab, filters }),
    [transacoes, debouncedSearch, statusTab, filters]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'i' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setShowImportDialog(true);
      }
      if (e.key === 'Escape') setSelectedIds(new Set());
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const exportData = useMemo(
    () =>
      montarExportData({
        transacoes,
        totalTransacoes,
        conciliadas,
        pendentes,
        percentualConciliado,
      }),
    [transacoes, totalTransacoes, conciliadas, pendentes, percentualConciliado]
  );

  return {
    // State
    mainTab,
    setMainTab,
    statusTab,
    setStatusTab,
    selectedBanco,
    setSelectedBanco,
    searchTerm,
    setSearchTerm,
    showImportDialog,
    setShowImportDialog,
    showManualDialog,
    setShowManualDialog,
    showSplitDialog,
    setShowSplitDialog,
    selectedTransacaoManual,
    setSelectedTransacaoManual,
    selectedTransacaoSplit,
    setSelectedTransacaoSplit,
    transacoes,
    transacoesQuery,
    transacoesImportadas,
    extratoImportado,
    filters,
    setFilters,
    selectedIds,
    setSelectedIds,
    showReportDialog,
    setShowReportDialog,
    importReport,
    isProcessingImport,
    showSugestoesFila,
    setShowSugestoesFila,
    ignorarDialogOpen,
    setIgnorarDialogOpen,
    isIgnorando,
    bulkIgnorarDialogOpen,
    setBulkIgnorarDialogOpen,
    isBulkIgnorando,
    // Data
    contasBancarias,
    lancamentosSistema,
    filteredTransacoes,
    exportData,
    // KPIs
    totalTransacoes,
    conciliadas,
    pendentes,
    percentualConciliado,
    // Handlers
    handleImportSuccess,
    handleConfirmarMatch,
    handleRejeitarMatch,
    handleConciliarManual,
    handleConciliarSplit,
    handleManualSuccess,
    handleConciliar,
    handleIgnorar,
    confirmarIgnorar,
    handleBulkConciliar,
    handleBulkIgnorar,
    confirmarBulkIgnorar,
    handleSplitSuccess,
    toggleSelect,
    toggleSelectAll,
    handleDesfazerConciliacao,
  };
}
