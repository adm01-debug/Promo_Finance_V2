import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES, GC_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { buscarCentrosCusto, buscarContasBancarias } from './financial/useEmpresasConfig';
// Re-export useDebounce from dedicated module
export { useDebounce } from './useDebounce';

/** Projeção mínima de empresas ativas (selects e prefetch do boot). */
async function buscarEmpresasMin() {
  const { data, error } = await supabase
    .from('empresas')
    .select('id, razao_social, nome_fantasia, cnpj, ativo')
    .eq('ativo', true)
    .order('razao_social');
  if (error) throw error;
  return data ?? [];
}

// PREFETCH CRITICAL DATA
//
// Cada prefetch usa a MESMA chave e o MESMO queryFn do hook consumidor
// (E-046/E-049): antes as chaves eram `['contas-bancarias']` e
// `['centros-custo']`, que nenhum hook lia (os consumidores usam a chave com
// escopo de empresa), e `['empresas']` com 5 colunas contaminava o
// `useEmpresas()` de `select('*')`.
export function usePrefetchCriticalData() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelado = false;

    /**
     * O prefetch só pode ocorrer com sessão válida. Sem isso, as tabelas
     * protegidas por RLS respondem 401 para o papel `anon` e poluem o console
     * na tela de login.
     */
    const prefetch = async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelado || !data.session) return;

      // Prefetch em paralelo para máxima velocidade
      await Promise.all([
        queryClient.prefetchQuery({
          queryKey: queryKeys.empresas.min(),
          queryFn: buscarEmpresasMin,
          staleTime: STALE_TIMES.static,
          gcTime: GC_TIMES.static,
        }),
        queryClient.prefetchQuery({
          queryKey: queryKeys.contasBancarias.list(),
          queryFn: () => buscarContasBancarias(),
          staleTime: STALE_TIMES.config,
        }),
        queryClient.prefetchQuery({
          queryKey: queryKeys.centrosCusto.list(),
          queryFn: () => buscarCentrosCusto(),
          staleTime: STALE_TIMES.static,
        }),
      ]);
    };

    void prefetch();

    return () => {
      cancelado = true;
    };
  }, [queryClient]);
}

// HOOKS PARA DADOS CRÍTICOS (Memoizados)
export function useEmpresas() {
  return useQuery({
    queryKey: queryKeys.empresas.min(),
    queryFn: buscarEmpresasMin,
    staleTime: STALE_TIMES.static,
    gcTime: GC_TIMES.static,
  });
}

export function useContasBancariasSelect() {
  return useQuery({
    queryKey: queryKeys.contasBancarias.select(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contas_bancarias')
        .select('id, banco, agencia, conta, empresa_id')
        .eq('ativo', true)
        .order('banco');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: STALE_TIMES.config,
    gcTime: GC_TIMES.normal,
  });
}

export function useCentrosCustoSelect() {
  return useQuery({
    queryKey: queryKeys.centrosCusto.select(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('centros_custo')
        .select('id, nome, codigo')
        .eq('ativo', true)
        .order('nome');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: STALE_TIMES.static,
    gcTime: GC_TIMES.static,
  });
}

// Hook for invalidating related queries efficiently
export function useInvalidateRelatedQueries() {
  const queryClient = useQueryClient();

  const invalidateFinancialData = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.dashboardKpis() });
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.fluxoCaixa() });
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.saldosPorBanco() });
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.evolucaoMensal() });
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.statusContas() });
  }, [queryClient]);

  const invalidateContasReceber = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.contasReceber.all() });
    invalidateFinancialData();
  }, [queryClient, invalidateFinancialData]);

  const invalidateContasPagar = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() });
    invalidateFinancialData();
  }, [queryClient, invalidateFinancialData]);

  const invalidateContasBancarias = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.contasBancarias.all() });
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.saldosPorBanco() });
    invalidateFinancialData();
  }, [queryClient, invalidateFinancialData]);

  const invalidateTransacoes = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.transacoesBancarias() });
    queryClient.invalidateQueries({ queryKey: queryKeys.raizes.conciliacao() });
    invalidateFinancialData();
  }, [queryClient, invalidateFinancialData]);

  return {
    invalidateFinancialData,
    invalidateContasReceber,
    invalidateContasPagar,
    invalidateContasBancarias,
    invalidateTransacoes,
  };
}

// Optimized select fields for common queries
export const SELECT_FIELDS = {
  contasReceber: `
    id,
    cliente_nome,
    descricao,
    valor,
    valor_recebido,
    data_vencimento,
    data_recebimento,
    status,
    tipo_cobranca,
    etapa_cobranca,
    numero_documento,
    created_at,
    cliente_id,
    centro_custo_id,
    conta_bancaria_id,
    empresa_id,
    clientes(razao_social, nome_fantasia, score),
    centros_custo(nome, codigo),
    contas_bancarias(banco)
  `,
  contasPagar: `
    id,
    fornecedor_nome,
    descricao,
    valor,
    valor_pago,
    data_vencimento,
    data_pagamento,
    status,
    tipo_cobranca,
    numero_documento,
    created_at,
    fornecedor_id,
    centro_custo_id,
    conta_bancaria_id,
    empresa_id,
    fornecedores(razao_social, nome_fantasia),
    centros_custo(nome, codigo),
    contas_bancarias(banco)
  `,
  transacoesBancarias: `
    id,
    data,
    descricao,
    valor,
    tipo,
    saldo,
    conciliada,
    conciliada_em,
    conta_bancaria_id,
    conta_pagar_id,
    conta_receber_id,
    contas_bancarias(banco, agencia, conta)
  `,
} as const;

// Pagination helper
export interface PaginationParams {
  page: number;
  pageSize: number;
}

export function getPaginationRange(params: PaginationParams) {
  const from = params.page * params.pageSize;
  const to = from + params.pageSize - 1;
  return { from, to };
}

// Note: useDebounce is re-exported from './useDebounce' at top of file

// Fábrica de queryKeys: fonte única em src/lib/query-keys.ts (E-049).
export { queryKeys } from '@/lib/query-keys';
