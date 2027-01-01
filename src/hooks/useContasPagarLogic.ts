import { todayISOLocal } from '@/lib/formatters';
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { toastDeleteWithUndo } from '@/lib/toast-with-undo';
import { useDebounce } from '@/hooks/useOptimizedQueries';
import {
  useContasPagar,
  useContasPagarPaginated,
  useCentrosCusto,
  useEmpresas,
  useContasBancarias,
  useDeleteContaPagar,
  useUpdateContaPagar,
} from '@/hooks/useFinancialData';
import { useConfiguracaoAprovacao, useCriarSolicitacaoAprovacao } from '@/hooks/useAprovacoes';
import { useAuth } from '@/hooks/useAuth';
import { useTableOptimization } from '@/hooks/useTableOptimization';
import { useBulkActions } from '@/hooks/useBulkActions';
import { useQuickDateFilter } from '@/components/ui/quick-date-filters.hooks';
import { supabase } from '@/integrations/supabase/client';
import { exigeAprovacao, type ContaDaAlcada } from '@/lib/alcadaPagamento';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { AdvancedFilters } from '@/components/ui/advanced-filters';
import { useGlobalFinancialFilter } from '@/hooks/useGlobalFinancialFilter';
import { useUrlPage } from '@/hooks/useUrlPage';
import { saldoEmAberto } from '@/lib/financeiro/saldo-em-aberto';
import type { ContaPagarType } from './useContasPagarLogic.types';
import {
  calcularKpisContasPagar,
  agruparHistoricoAprovacao,
  montarAprovacaoStatusMap,
  filtrarContasPagar,
  ordenarContasPagar,
  calcularStatusAprovacao,
  separarBaixaEmMassa,
  STATUS_EM_ABERTO,
} from './useContasPagarLogic.calculos';

export function useContasPagarLogic() {
  const { currentEmpresaId, currentBankAccountId } = useGlobalFinancialFilter();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [centroCustoFilter, setCentroCustoFilter] = useState<string>('all');
  const [aprovacaoFilter, setAprovacaoFilter] = useState<string>('all');
  const [ordenacao, setOrdenacao] = useState<string>('vencimento');
  const [formOpen, setFormOpen] = useState(false);
  const [pagamentoDialogOpen, setPagamentoDialogOpen] = useState(false);
  const [pixDialogOpen, setPixDialogOpen] = useState(false);
  const [aprovacaoDialogOpen, setAprovacaoDialogOpen] = useState(false);
  const [contaParaAprovacao, setContaParaAprovacao] = useState<ContaPagarType | null>(null);
  const [selectedConta, setSelectedConta] = useState<ContaPagarType | null>(null);
  const [editingConta, setEditingConta] = useState<ContaPagarType | null>(null);
  const [observacoesAprovacao, setObservacoesAprovacao] = useState('');
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>({});
  // Página na URL (?page=): Voltar do detalhe e link compartilhado (N-021).
  const [currentPage, setCurrentPage] = useUrlPage();
  const [pageSize, setPageSize] = useState(10);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingConta, setDeletingConta] = useState<ContaPagarType | null>(null);

  // Empresa já conhecida: o EmpresaScopeProvider de cada rota redispara
  // 'sync-financial-filters' com a mesma empresa ao montar (reload, link, Voltar)
  // e isso não pode apagar o ?page= da URL. Só troca real volta à página 1.
  const ultimaEmpresaRef = useRef(currentEmpresaId);
  useEffect(() => {
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;

      const { empresaId } = detail;
      if (empresaId && empresaId !== 'all') {
        setAdvancedFilters((prev) => ({ ...prev, empresaId }));
        const anterior = ultimaEmpresaRef.current;
        ultimaEmpresaRef.current = empresaId;
        if (anterior && anterior !== empresaId) setCurrentPage(1);
      }
    };
    window.addEventListener('sync-financial-filters', handleSync);
    return () => window.removeEventListener('sync-financial-filters', handleSync);
  }, [setCurrentPage]);

  const { filterType, handleFilterChange, filterByDate } = useQuickDateFilter();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const {
    data: paginatedResult,
    isLoading,
    isPlaceholderData: isUpdating,
    ...paginatedQuery
  } = useContasPagarPaginated({
    page: currentPage,
    pageSize,
    search: debouncedSearch,
    status: statusFilter,
    centroCustoId: centroCustoFilter,
    empresaId: currentEmpresaId || 'all',
    contaBancariaId: currentBankAccountId || 'all',
  });

  const { data: allContasRawAgregado } = useContasPagar(currentEmpresaId || 'all');
  const allContasRaw = allContasRawAgregado?.rows ?? [];
  // valor/data_vencimento são NOT NULL na tabela base mas nullable no tipo da
  // view; normalizamos uma vez para os KPIs e filtros.
  const allContas = useMemo(
    () =>
      allContasRaw.map((c) => ({
        ...c,
        valor: c.valor ?? 0,
        data_vencimento: c.data_vencimento ?? '',
      })),
    [allContasRaw]
  );
  const { data: centrosCusto = [] } = useCentrosCusto();
  const { data: empresas = [] } = useEmpresas();
  const { data: contasBancarias = [] } = useContasBancarias();
  const {
    data: configuracao,
    isPending: carregandoConfiguracao,
    isError: erroConfiguracao,
  } = useConfiguracaoAprovacao(currentEmpresaId || undefined);
  const criarSolicitacaoMutation = useCriarSolicitacaoAprovacao();
  const deleteMutation = useDeleteContaPagar();
  const updateMutation = useUpdateContaPagar();

  // A view `vw_contas_pagar_painel` expõe os campos do painel (nomes
  // desnormalizados) mas não replica colunas internas da tabela base
  // (`deleted_at`, `transacao_conciliada_id`). A UI só consome os campos do
  // painel, então normalizamos aqui na fronteira de dados.
  const contas = (paginatedResult?.data ?? []) as unknown as ContaPagarType[];

  const totalCount = paginatedResult?.totalCount || 0;
  const totalPages = paginatedResult?.totalPages || 1;

  // N-021: página da URL além do total (link ?page=99, ou Voltar para ?page=6
  // com um filtro que só tem 1 página) deixaria a tabela vazia e o paginador
  // escondido. Corrige para a última página sem empilhar no histórico.
  useEffect(() => {
    if (paginatedResult && currentPage > totalPages) {
      setCurrentPage(totalPages, { replace: true });
    }
  }, [paginatedResult, currentPage, totalPages, setCurrentPage]);

  // Fetch approval requests
  const {
    data: solicitacoesAprovacao = [],
    isPending: carregandoSolicitacoes,
    isError: erroSolicitacoes,
  } = useQuery({
    // Aninhada sob a raiz ['solicitacoes-aprovacao'] que as mutations de
    // useAprovacoes/financial-actions já invalidam por prefixo — mesmo padrão de
    // useTotaisFinanceiros.ts:30-39. Nenhum onSuccess precisa ser tocado.
    queryKey: ['solicitacoes-aprovacao', 'detalhes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('solicitacoes_aprovacao')
        .select(
          'id, conta_pagar_id, status, motivo_rejeicao, aprovado_em, aprovado_por, solicitado_em, solicitado_por, observacoes'
        )
        .order('solicitado_em', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch profiles
  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles-aprovadores'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('id, full_name, email');
      if (error) throw error;
      return data || [];
    },
  });

  // Maps
  const profilesMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const aprovacaoStatusMap = useMemo(
    () => montarAprovacaoStatusMap(solicitacoesAprovacao),
    [solicitacoesAprovacao]
  );
  const historicoAprovacaoPorConta = useMemo(
    () => agruparHistoricoAprovacao(solicitacoesAprovacao),
    [solicitacoesAprovacao]
  );

  // KPIs, filtragem e ordenação: funções puras em useContasPagarLogic.calculos.ts
  const requerAprovacao = (conta: ContaDaAlcada) => exigeAprovacao(conta, configuracao);

  const {
    totalPagar,
    totalVencido,
    totalPagoMes,
    totalPagoMesAnterior,
    venceHoje,
    countPendentesAprovacao,
    countAprovacoesUrgentes,
    valorAprovacoesUrgentes,
  } = calcularKpisContasPagar(allContas, aprovacaoStatusMap, requerAprovacao);

  const filteredContas = filtrarContasPagar(
    filterByDate(contas),
    aprovacaoFilter,
    advancedFilters,
    aprovacaoStatusMap,
    requerAprovacao
  );

  const sortedContas = ordenarContasPagar(
    filteredContas,
    ordenacao,
    aprovacaoStatusMap,
    requerAprovacao
  );
  // Table optimization
  const { getRowAnimation } = useTableOptimization(sortedContas.length);

  // Bulk actions
  const bulkActionsHook = useBulkActions({
    items: sortedContas,
    getItemId: (conta) => conta.id,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contas-pagar'] }),
  });

  // Handlers
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  const handleCentroCustoChange = (value: string) => {
    setCentroCustoFilter(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  const handleOpenDeleteDialog = (conta: ContaPagarType) => {
    setDeletingConta(conta);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConta = async () => {
    if (!deletingConta) return;

    const contaBackup = { ...deletingConta };
    setDeleteDialogOpen(false);
    setDeletingConta(null);

    toastDeleteWithUndo({
      item: contaBackup,
      itemName: `Conta "${contaBackup.descricao}"`,
      onDelete: async () => {
        await deleteMutation.mutateAsync(contaBackup.id);
      },
      onRestore: async (item) => {
        // O DELETE é diferido (onConfirm do toast). Desfazer antes disso só
        // precisa garantir que a linha está ativa.
        const { error } = await supabase
          .from('contas_pagar')
          .update({ deleted_at: null })
          .eq('id', item.id);
        if (error) throw error;
        queryClient.invalidateQueries({ queryKey: ['contas-pagar'] });
      },
    });
  };

  const abrirModalAprovacao = (conta: ContaPagarType) => {
    setContaParaAprovacao(conta);
    setObservacoesAprovacao('');
    setAprovacaoDialogOpen(true);
  };

  const handleConfirmarSolicitacao = async () => {
    if (!user || !contaParaAprovacao) {
      toast.error('Usuário não autenticado');
      return;
    }

    try {
      await criarSolicitacaoMutation.mutateAsync({
        contaPagarId: contaParaAprovacao.id,
        observacoes: observacoesAprovacao || undefined,
      });
      toast.success('Solicitação de aprovação enviada com sucesso');
      setAprovacaoDialogOpen(false);
      setContaParaAprovacao(null);
      setObservacoesAprovacao('');
    } catch {
      toast.error('Erro ao solicitar aprovação');
    }
  };

  // A versão esperada do lock é congelada no MOMENTO DA SELEÇÃO: guardar
  // só o id e ler updated_at na hora do lote pegaria a versão de um refetch
  // posterior — edição alheia entre seleção e ação passaria pelo lock.
  const versoesNaSelecao = useRef(new Map<string, string | null>());

  const toggleSelectComVersao = useCallback(
    (id: string) => {
      if (versoesNaSelecao.current.has(id)) {
        versoesNaSelecao.current.delete(id);
      } else {
        const row = sortedContas.find((c) => c.id === id) ?? allContas.find((c) => c.id === id);
        versoesNaSelecao.current.set(id, row?.updated_at ?? null);
      }
      bulkActionsHook.toggleSelect(id);
    },
    [sortedContas, allContas, bulkActionsHook]
  );

  const selectAllComVersao = useCallback(() => {
    const todosSelecionados =
      sortedContas.length > 0 && sortedContas.every((c) => bulkActionsHook.selectedIds.has(c.id));
    if (todosSelecionados) {
      versoesNaSelecao.current.clear();
    } else {
      for (const c of sortedContas) versoesNaSelecao.current.set(c.id, c.updated_at ?? null);
    }
    bulkActionsHook.selectAll();
  }, [sortedContas, bulkActionsHook]);

  // A seleção em massa persiste entre páginas, mas sortedContas só cobre a
  // página atual: busca a linha na lista completa. O snapshot é tirado uma
  // vez, no início da ação — durante o lote cada sucesso invalida e refaz
  // ['contas-pagar'], e reler allContas por item pegaria o updated_at de uma
  // escrita alheia posterior à seleção, fazendo o lock passar com a versão
  // do outro usuário. Reler quando a conta está fora da janela carregada
  // fingiria a mesma leitura da seleção: sem versão vista registrada, falha
  // pedindo recarga em vez de burlar o lock.
  type ContaSelecionada = {
    updated_at: string | null;
    valor: number | null;
    valor_pago: number | null;
    status: string | null;
    aprovado_por: string | null;
    fornecedor_id: string | null;
  };
  const snapshotSelecionadas = (): Map<string, ContaSelecionada> => {
    const selecionadas = new Map<string, ContaSelecionada>();
    for (const id of versoesNaSelecao.current.keys()) {
      if (!bulkActionsHook.selectedIds.has(id)) versoesNaSelecao.current.delete(id);
    }
    for (const id of bulkActionsHook.selectedIds) {
      const local = sortedContas.find((c) => c.id === id) ?? allContas.find((c) => c.id === id);
      if (!local) {
        throw new Error(
          'Conta fora da janela carregada — recarregue a lista e repita a ação em massa.'
        );
      }
      selecionadas.set(id, {
        updated_at: versoesNaSelecao.current.get(id) ?? local.updated_at,
        valor: local.valor,
        valor_pago: local.valor_pago ?? null,
        status: local.status,
        aprovado_por: local.aprovado_por,
        fornecedor_id: local.fornecedor_id ?? null,
      });
    }
    return selecionadas;
  };

  const snapshotOuToast = () => {
    try {
      return snapshotSelecionadas();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Seleção inválida para ação em massa');
      return null;
    }
  };

  const handleBulkMarkAsPaid = () => {
    // Alçada ainda não lida (carregando ou erro) bloqueia, como no
    // RegistrarPagamentoDialog: sem config/solicitações, requerAprovacao e o
    // mapa de status liberariam título acima da faixa sem aprovação.
    if (carregandoConfiguracao || erroConfiguracao || carregandoSolicitacoes || erroSolicitacoes) {
      toast.error(
        'Não foi possível verificar a alçada de aprovação. Aguarde ou recarregue a página e tente de novo.'
      );
      return;
    }
    const selecionadas = snapshotOuToast();
    if (!selecionadas) return;
    const { elegiveis, puladasAprovacao, puladasStatus } = separarBaixaEmMassa(
      Array.from(selecionadas, ([id, c]) => ({ ...c, id, valor: c.valor ?? 0 })),
      aprovacaoStatusMap,
      requerAprovacao
    );
    const pulos = [
      puladasAprovacao.length > 0 &&
        `${puladasAprovacao.length} pulado(s) por precisar de aprovação`,
      puladasStatus.length > 0 && `${puladasStatus.length} pulado(s) por não estar em aberto`,
    ]
      .filter(Boolean)
      .join('; ');
    if (elegiveis.length === 0) {
      toast.error(`Nenhum título marcado como pago: ${pulos}.`);
      return;
    }
    bulkActionsHook.executeBulkAction(
      async (id) => {
        const conta = selecionadas.get(id);
        // O pagamento entra pelo caixa e o banco deriva valor_pago e status
        // (etapa 121/122). O lock otimista continua: a versão vista na seleção
        // vai como p_expected_updated_at, e o banco recusa com conflito_versao
        // se alguém mexeu no título nesse meio-tempo.
        const { error } = await supabaseDyn.rpc('registrar_pagamento_titulo', {
          p_conta_pagar_id: id,
          // Só o que falta: o valor cheio pagaria de novo o que um título
          // parcial já pagou.
          p_valor: saldoEmAberto(conta?.valor, conta?.valor_pago),
          p_data: todayISOLocal(),
          p_observacoes: 'Baixa em massa',
          p_expected_updated_at: conta?.updated_at ?? undefined,
        });
        if (error) throw error;
      },
      {
        showProgress: true,
        continueOnError: true,
        ids: elegiveis,
        resumoExtra: pulos ? `${pulos}.` : undefined,
      }
    );
  };

  const handleBulkCancel = () => {
    const selecionadas = snapshotOuToast();
    if (!selecionadas) return;
    // Etapa 100: o gatilho trg_contas_pagar_transicao_status recusa sair de
    // 'pago'/'cancelado'. Sem pular as não elegíveis o lote vira uma pilha de
    // erros por item. Mesmo padrão do handleBulkMarkAsPaid (separarBaixaEmMassa).
    const elegiveis: string[] = [];
    const puladasStatus: string[] = [];
    for (const [id, conta] of selecionadas) {
      if (conta.status && STATUS_EM_ABERTO.has(conta.status)) elegiveis.push(id);
      else puladasStatus.push(id);
    }
    if (elegiveis.length === 0) {
      toast.error('Nenhum título pode ser cancelado', {
        description: 'Só títulos em aberto (pendente, vencido ou parcial) podem ser cancelados.',
      });
      return;
    }
    bulkActionsHook.executeBulkAction(
      async (id) => {
        await updateMutation.mutateAsync({
          id,
          expected_updated_at: selecionadas.get(id)?.updated_at ?? null,
          status: 'cancelado',
        });
      },
      {
        showProgress: true,
        continueOnError: true,
        ids: elegiveis,
        resumoExtra: puladasStatus.length
          ? `${puladasStatus.length} pulado(s): já pago ou cancelado`
          : undefined,
      }
    );
  };

  const getApprovalStatus = (conta: ContaPagarType) =>
    calcularStatusAprovacao(conta, aprovacaoStatusMap, requerAprovacao);

  return {
    // State
    searchTerm,
    statusFilter,
    centroCustoFilter,
    aprovacaoFilter,
    ordenacao,
    formOpen,
    pagamentoDialogOpen,
    pixDialogOpen,
    aprovacaoDialogOpen,
    contaParaAprovacao,
    selectedConta,
    editingConta,
    observacoesAprovacao,
    advancedFilters,
    currentPage,
    pageSize,
    deleteDialogOpen,
    deletingConta,
    filterType,

    // Data
    sortedContas,
    centrosCusto,
    totalCount,
    totalPages,
    isLoading,
    isUpdating,
    isError: paginatedQuery.isError,
    error: paginatedQuery.error,
    refetchContas: paginatedQuery.refetch,
    profilesMap,
    historicoAprovacaoPorConta,
    empresas,
    contasBancarias,

    // KPIs
    totalPagar,
    totalPagoMes,
    totalVencido,
    venceHoje,
    totalPagoMesAnterior,
    countPendentesAprovacao,
    countAprovacoesUrgentes,
    valorAprovacoesUrgentes,
    valorMinimoAprovacao: configuracao?.valor_minimo_aprovacao || 0,
    // A pagina repassa ao RegistrarPagamentoDialog, para lista e dialogo
    // decidirem a aprovacao pela MESMA empresa.
    empresaIdAtual: currentEmpresaId || undefined,

    // Bulk actions
    ...bulkActionsHook,
    toggleSelect: toggleSelectComVersao,
    selectAll: selectAllComVersao,

    // Handlers
    setFormOpen,
    setPagamentoDialogOpen,
    setPixDialogOpen,
    setAprovacaoDialogOpen,
    setSelectedConta,
    setEditingConta,
    setObservacoesAprovacao,
    setAdvancedFilters,
    setCurrentPage,
    setDeleteDialogOpen,
    setAprovacaoFilter,
    setOrdenacao,
    handleSearchChange,
    handleStatusChange,
    handleCentroCustoChange,
    handlePageSizeChange,
    handleOpenDeleteDialog,
    handleDeleteConta,
    abrirModalAprovacao,
    handleConfirmarSolicitacao,
    handleFilterChange,
    handleBulkMarkAsPaid,
    handleBulkCancel,
    getRowAnimation,
    getApprovalStatus,
    criarSolicitacaoMutation,
  };
}
