import { parseDateOnly, todayISOLocal } from '@/lib/formatters';
import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { toastDeleteWithUndo } from '@/lib/toast-with-undo';
import {
  useContasReceber,
  useContasReceberPaginated,
  useCentrosCusto,
  useEmpresas,
  useContasBancarias,
} from '@/hooks/useFinancialData';
import { useDebounce } from '@/hooks/useOptimizedQueries';
import { useSorting } from '@/components/ui/sortable-header.hooks';
import { useTableOptimization } from '@/hooks/useTableOptimization';
import { useBulkActions } from '@/hooks/useBulkActions';
import { useQuickDateFilter } from '@/components/ui/quick-date-filters.hooks';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { useQueryClient } from '@tanstack/react-query';
import { AdvancedFilters } from '@/components/ui/advanced-filters';
import { useGlobalFinancialFilter } from '@/hooks/useGlobalFinancialFilter';
import type { ContaReceberWithRelations } from '@/components/contas-receber/ContasReceberTableRow';
import { calculateCollectionStage } from '@/lib/collection-engine';
import {
  calcularKpisContasReceber,
  statusAceitaBaixa,
  statusAceitaCancelamento,
} from './useContasReceberLogic.calculos';
import { useUrlPage } from '@/hooks/useUrlPage';
import { saldoEmAberto } from '@/lib/financeiro/saldo-em-aberto';

export function useContasReceberLogic() {
  const { currentEmpresaId } = useGlobalFinancialFilter();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [centroCustoFilter, setCentroCustoFilter] = useState<string>('all');
  const [empresaFilter, setEmpresaFilter] = useState<string>('all');
  const [formaFilter, setFormaFilter] = useState<string>('all');
  const [contaBancariaFilter, setContaBancariaFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [recebimentoDialogOpen, setRecebimentoDialogOpen] = useState(false);
  const [selectedConta, setSelectedConta] = useState<ContaReceberWithRelations | null>(null);
  const [editingConta, setEditingConta] = useState<ContaReceberWithRelations | null>(null);
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>({});
  // Página na URL (?page=): Voltar do detalhe e link compartilhado (N-021).
  const [currentPage, setCurrentPage] = useUrlPage();
  const [pageSize, setPageSize] = useState(10);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingConta, setDeletingConta] = useState<ContaReceberWithRelations | null>(null);
  const [isDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailConta, setDetailConta] = useState<ContaReceberWithRelations | null>(null);
  const [cobrancaDialogOpen, setCobrancaDialogOpen] = useState(false);
  const [cobrancaConta, setCobrancaConta] = useState<ContaReceberWithRelations | null>(null);
  const [descontoDialogOpen, setDescontoDialogOpen] = useState(false);
  const [descontoConta, setDescontoConta] = useState<ContaReceberWithRelations | null>(null);
  const [baixaDialogOpen, setBaixaDialogOpen] = useState(false);
  const [webhookDialogOpen, setWebhookDialogOpen] = useState(false);

  // Empresa já conhecida: o EmpresaScopeProvider de cada rota redispara
  // 'sync-financial-filters' com a mesma empresa ao montar (reload, link, Voltar)
  // e isso não pode apagar o ?page= da URL. Só troca real volta à página 1.
  const ultimaEmpresaRef = useRef(currentEmpresaId);
  // Sincroniza com filtros globais via eventos
  useEffect(() => {
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;

      const { empresaId, bankAccountId } = detail;
      if (empresaId && empresaId !== 'all') {
        setEmpresaFilter(empresaId);
        const anterior = ultimaEmpresaRef.current;
        ultimaEmpresaRef.current = empresaId;
        if (anterior && anterior !== empresaId) setCurrentPage(1);
      }
      if (bankAccountId !== undefined) {
        setContaBancariaFilter(bankAccountId || 'all');
        setCurrentPage(1);
      }
    };
    window.addEventListener('sync-financial-filters', handleSync);
    return () => window.removeEventListener('sync-financial-filters', handleSync);
  }, [setCurrentPage]);

  const queryClient = useQueryClient();

  const { filterType, handleFilterChange, filterByDate } = useQuickDateFilter();

  const listaQuery = useContasReceberPaginated({
    page: currentPage,
    pageSize,
    search: debouncedSearch,
    status: statusFilter,
    centroCustoId: centroCustoFilter,
    empresaId: empresaFilter,
    contaBancariaId: contaBancariaFilter,
  });
  const { data: paginatedResult, isLoading, isPlaceholderData: isUpdating } = listaQuery;

  const kpisQuery = useContasReceber(currentEmpresaId || 'all');
  const { data: allContasAgregado } = kpisQuery;
  const allContas = allContasAgregado?.rows ?? [];
  const { data: centrosCusto = [] } = useCentrosCusto();
  const { data: empresas = [] } = useEmpresas();
  const { data: contasBancarias = [] } = useContasBancarias();

  const contas = useMemo(() => paginatedResult?.data || [], [paginatedResult]);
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

  // Handlers
  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchTerm(value);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );
  const handleStatusChange = useCallback(
    (value: string) => {
      setStatusFilter(value);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );
  const handleCentroCustoChange = useCallback(
    (value: string) => {
      setCentroCustoFilter(value);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );
  const handleEmpresaChange = useCallback(
    (value: string) => {
      setEmpresaFilter(value);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );
  const handleFormaChange = useCallback(
    (value: string) => {
      setFormaFilter(value);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );
  const handleContaBancariaChange = useCallback(
    (value: string) => {
      setContaBancariaFilter(value);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );
  const handlePageSizeChange = useCallback(
    (size: number) => {
      setPageSize(size);
      setCurrentPage(1);
    },
    [setCurrentPage]
  );

  const handleOpenDeleteDialog = useCallback((conta: ContaReceberWithRelations) => {
    setDeletingConta(conta);
    setDeleteDialogOpen(true);
  }, []);

  const handleDeleteConta = useCallback(async () => {
    if (!deletingConta) return;
    const contaBackup = { ...deletingConta };
    setDeleteDialogOpen(false);
    setDeletingConta(null);
    toastDeleteWithUndo({
      item: contaBackup,
      itemName: `Conta "${contaBackup.descricao}"`,
      onDelete: async () => {
        // D1-CR-14: exclusão FÍSICA apagava o histórico de recebimento.
        // Soft delete: o título sai da tela (as views de painel filtram
        // deleted_at) mas continua auditável e restaurável.
        const { error } = await supabase
          .from('contas_receber')
          .update({ deleted_at: new Date().toISOString() })
          .eq('id', contaBackup.id);
        if (error) throw error;
        queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
      },
      onRestore: async (item) => {
        const { error } = await supabase
          .from('contas_receber')
          .update({ deleted_at: null })
          .eq('id', item.id);
        if (error) throw error;
        queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
      },
    });
  }, [deletingConta, queryClient]);

  // View/Detail drawer
  const handleViewConta = useCallback((conta: ContaReceberWithRelations) => {
    setDetailConta(conta);
    setDetailDrawerOpen(true);
  }, []);

  // Enviar cobrança
  const handleEnviarCobranca = useCallback((conta: ContaReceberWithRelations) => {
    setCobrancaConta(conta);
    setCobrancaDialogOpen(true);
  }, []);

  // Aplicar desconto (#12)
  const handleAplicarDesconto = useCallback((conta: ContaReceberWithRelations) => {
    setDescontoConta(conta);
    setDescontoDialogOpen(true);
  }, []);

  // Sincronizar etapas de cobrança (Régua de Cobrança Automática)
  const handleSyncStages = useCallback(async () => {
    const contasToUpdate = allContas.filter(
      (c) => c.status !== 'pago' && c.status !== 'recebido' && c.status !== 'cancelado'
    );

    if (contasToUpdate.length === 0) {
      toast.info('Nenhuma conta pendente para sincronizar.');
      return;
    }

    const promise = async () => {
      let updatedCount = 0;
      for (const conta of contasToUpdate) {
        if (!conta.id) continue;
        const newStage = calculateCollectionStage(conta.data_vencimento ?? '', conta.status ?? '');
        if (newStage && newStage !== conta.etapa_cobranca) {
          const { error } = await supabase
            .from('contas_receber')
            .update({ etapa_cobranca: newStage })
            .eq('id', conta.id);

          if (!error) updatedCount++;
        }
      }
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
      return updatedCount;
    };

    toast.promise(promise(), {
      loading: 'Processando régua de cobrança...',
      success: (count) => `${count} títulos atualizados na régua.`,
      error: 'Erro ao sincronizar régua.',
    });
  }, [allContas, queryClient]);

  // KPI drill-down (#28)
  const handleKpiClick = useCallback(
    (filter: string) => {
      if (filter === 'all') {
        setStatusFilter('all');
      } else if (filter === 'vence_hoje') {
        setStatusFilter('pendente');
        handleFilterChange('today', null);
      } else if (filter === 'vence_semana') {
        setStatusFilter('pendente');
        handleFilterChange('week', null);
      } else {
        setStatusFilter(filter);
      }
      setCurrentPage(1);
    },
    [handleFilterChange, setCurrentPage]
  );

  // KPIs with temporal comparison (#4, #5)
  const kpis = useMemo(() => calcularKpisContasReceber(allContas), [allContas]);

  // Client-side filtering
  const filteredContas = useMemo(() => {
    return filterByDate(contas).filter((c) => {
      let match = true;
      if (advancedFilters.dataVencimentoInicio) {
        match = parseDateOnly(c.data_vencimento) >= advancedFilters.dataVencimentoInicio;
      }
      if (advancedFilters.dataVencimentoFim) {
        match = match && parseDateOnly(c.data_vencimento) <= advancedFilters.dataVencimentoFim;
      }
      if (advancedFilters.valorMinimo !== undefined) {
        match = match && c.valor >= advancedFilters.valorMinimo;
      }
      if (advancedFilters.valorMaximo !== undefined) {
        match = match && c.valor <= advancedFilters.valorMaximo;
      }
      if (advancedFilters.tipoCobranca) {
        match = match && c.tipo_cobranca === advancedFilters.tipoCobranca;
      }
      // Empresa filter (#3)
      if (empresaFilter !== 'all') {
        match = match && c.empresa_id === empresaFilter;
      }
      // Conta Bancária filter
      if (contaBancariaFilter !== 'all') {
        match = match && c.conta_bancaria_id === contaBancariaFilter;
      }
      // Forma de pagamento filter (#32)
      if (formaFilter !== 'all') {
        match = match && c.tipo_cobranca === formaFilter;
      }

      return match;
    });
  }, [contas, advancedFilters, filterByDate, empresaFilter, formaFilter, contaBancariaFilter]);

  const {
    sortedData: sortedContas,
    sortKey,
    sortDirection,
    handleSort,
  } = useSorting(filteredContas, 'data_vencimento');
  const { getRowAnimation } = useTableOptimization(sortedContas.length);

  const bulkActionsHook = useBulkActions({
    items: sortedContas,
    getItemId: (conta) => conta.id,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contas-receber'] }),
  });

  // Etapa 101: separa da seleção os ids que a matriz de transição aceita, para
  // a ação em massa não enviar ao banco o que o gatilho recusaria.
  const selectedIdsParaBulk = useCallback(
    (aceita: (status: string | null | undefined) => boolean) =>
      Array.from(bulkActionsHook.selectedIds)
        .filter((id): id is string => typeof id === 'string')
        .filter((id) => {
          const c = allContas.find((x) => x.id === id);
          return !!c && aceita(c.status);
        }),
    [allContas, bulkActionsHook.selectedIds]
  );

  const handleBulkMarkAsReceived = useCallback(() => {
    // Etapa 101: só título em aberto pode ser baixado; recebido/pago e
    // cancelado ficam de fora (o gatilho recusaria item por item).
    const elegiveis = selectedIdsParaBulk(statusAceitaBaixa);
    if (elegiveis.length === 0) {
      toast.error('Nenhum título pode ser recebido', {
        description:
          'Só títulos em aberto (pendente, vencido, atrasado ou parcial) podem ser baixados.',
      });
      return;
    }
    void bulkActionsHook.executeBulkAction(
      async (id) => {
        const conta = sortedContas.find((c) => c.id === id);
        // Mesmo caminho de escrita da baixa individual (etapa 121): o saldo em
        // aberto entra como recebimento no caixa e o banco deriva valor e
        // status. Gravar valor_recebido à mão seria apagado pelo gatilho. O
        // valor cheio lançaria de novo o que um título parcial já recebeu.
        const { error } = await supabaseDyn.rpc('registrar_recebimento_titulo', {
          p_conta_receber_id: id,
          p_valor: saldoEmAberto(conta?.valor, conta?.valor_recebido),
          p_data: todayISOLocal(),
          p_observacoes: 'Baixa em massa',
          // Mesmo lock otimista da baixa em massa de pagar: a versao vista na
          // selecao vai no parametro e o banco recusa com conflito_versao se o
          // titulo mudou. Sem ele a chamada caia na sobrecarga antiga, sem lock.
          p_expected_updated_at: conta?.updated_at ?? undefined,
        });
        if (error) throw error;
      },
      {
        showProgress: true,
        ids: elegiveis,
        resumoExtra:
          elegiveis.length < bulkActionsHook.selectedIds.size
            ? `${bulkActionsHook.selectedIds.size - elegiveis.length} pulado(s): já recebido ou cancelado`
            : undefined,
      }
    );
  }, [bulkActionsHook, sortedContas, selectedIdsParaBulk]);

  const handleBulkCancel = useCallback(() => {
    // Etapa 101: o gatilho trg_contas_receber_transicao_status recusa sair de
    // recebido/pago (só estorno para parcial) e 'cancelado' é terminal. Pular
    // as não elegíveis evita o lote virar pilha de erros por item.
    const elegiveis = selectedIdsParaBulk(statusAceitaCancelamento);
    if (elegiveis.length === 0) {
      toast.error('Nenhum título pode ser cancelado', {
        description: 'Só títulos em aberto ou em acordo podem ser cancelados.',
      });
      return;
    }
    void bulkActionsHook.executeBulkAction(
      async (id) => {
        const { error } = await supabase
          .from('contas_receber')
          .update({ status: 'cancelado' })
          .eq('id', id);
        if (error) throw error;
      },
      {
        showProgress: true,
        ids: elegiveis,
        resumoExtra:
          elegiveis.length < bulkActionsHook.selectedIds.size
            ? `${bulkActionsHook.selectedIds.size - elegiveis.length} pulado(s): já recebido ou cancelado`
            : undefined,
      }
    );
  }, [bulkActionsHook, selectedIdsParaBulk]);

  return {
    searchTerm,
    statusFilter,
    centroCustoFilter,
    empresaFilter,
    formaFilter,
    contaBancariaFilter,
    handleContaBancariaChange,
    formOpen,
    recebimentoDialogOpen,
    selectedConta,
    editingConta,
    advancedFilters,
    currentPage,
    pageSize,
    deleteDialogOpen,
    deletingConta,
    isDeleting,
    isLoading,
    isUpdating,
    listaQuery,
    kpisQuery,
    filterType,
    viewMode,
    detailDrawerOpen,
    detailConta,
    cobrancaDialogOpen,
    cobrancaConta,
    descontoDialogOpen,
    descontoConta,
    contas,
    sortedContas,
    centrosCusto,
    empresas,
    contasBancarias,
    totalCount,
    totalPages,
    kpis,
    sortKey,
    sortDirection,
    handleSearchChange,
    handleStatusChange,
    handleCentroCustoChange,
    handleEmpresaChange,
    handleFormaChange,
    handlePageSizeChange,
    handleSort,
    handleOpenDeleteDialog,
    handleDeleteConta,
    handleFilterChange,
    handleBulkMarkAsReceived,
    handleBulkCancel,
    handleViewConta,
    handleEnviarCobranca,
    handleKpiClick,
    handleAplicarDesconto,
    handleSyncStages,
    setFormOpen,
    setRecebimentoDialogOpen,
    setSelectedConta,
    setEditingConta,
    setAdvancedFilters,
    setCurrentPage,
    setDeleteDialogOpen,
    setViewMode,
    setDetailDrawerOpen,
    setCobrancaDialogOpen,
    setDescontoDialogOpen,
    baixaDialogOpen,
    setBaixaDialogOpen,
    webhookDialogOpen,
    setWebhookDialogOpen,
    ...bulkActionsHook,
    getRowAnimation,
  };
}
