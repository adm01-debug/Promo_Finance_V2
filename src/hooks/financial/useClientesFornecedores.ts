import { useQuery } from '@tanstack/react-query';
import { STALE_TIMES, manterPaginaAnterior } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { supabase } from '@/integrations/supabase/client';
import { fetchExternalData, isExternalDataNotConfigured } from './externalData';
import type { Cliente, ExternalCliente, Fornecedor } from './types';

interface FetchResult<T> {
  data: T[];
  total: number;
  total_pages: number;
  fallback?: boolean;
}

/*
 * Escopo de empresa (E-052): a base externa (Edge Function `external-data`) é
 * um cadastro único compartilhado por todas as empresas — a própria função
 * documenta que não há partição por empresa lá. O fallback local, porém, lê
 * `clientes`/`fornecedores` deste banco, que são por empresa: filtra sempre
 * pela empresa ativa, e sem empresa nenhuma consulta sai (`enabled`).
 */
async function fetchClientesFromLocal(
  empresaId: string | null
): Promise<FetchResult<ExternalCliente>> {
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('empresa_id', exigirEmpresa(empresaId))
    // FIN-12: cadastro arquivado nao aparece para escolher em novo titulo.
    .is('deleted_at', null)
    .order('razao_social', { ascending: true })
    .limit(200);
  if (error) throw error;
  const rows = (data ?? []) as unknown as ExternalCliente[];
  return { data: rows, total: rows.length, total_pages: 1 };
}

async function fetchFornecedoresFromLocal(
  empresaId: string | null
): Promise<FetchResult<ExternalCliente>> {
  const { data, error } = await supabase
    .from('fornecedores')
    .select('*')
    .eq('empresa_id', exigirEmpresa(empresaId))
    // FIN-12: cadastro arquivado nao aparece para escolher em novo titulo.
    .is('deleted_at', null)
    .order('razao_social', { ascending: true })
    .limit(200);
  if (error) throw error;
  const rows = (data ?? []) as unknown as ExternalCliente[];
  return { data: rows, total: rows.length, total_pages: 1 };
}

export function useClientes() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: queryKeys.clientes.externos(currentEmpresaId),
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const result = await fetchExternalData<ExternalCliente>({
        tabela: 'clientes',
        limit: 200,
      });
      if (isExternalDataNotConfigured(result)) {
        const fallback = await fetchClientesFromLocal(currentEmpresaId);
        return fallback.data;
      }
      return (result.data || []) as ExternalCliente[];
    },
    retry: 2,
    staleTime: 5 * 60 * 1000,
  });
}

export function useFornecedores() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: queryKeys.fornecedores.externos(currentEmpresaId),
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const result = await fetchExternalData<ExternalCliente>({
        tabela: 'fornecedores',
        limit: 200,
      });
      if (isExternalDataNotConfigured(result)) {
        const fallback = await fetchFornecedoresFromLocal(currentEmpresaId);
        return fallback.data;
      }
      return (result.data || []) as ExternalCliente[];
    },
    retry: 2,
    staleTime: 5 * 60 * 1000,
  });
}

export interface PaginatedClientesParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  estado?: string;
  scoreRange?: string;
}

export function useClientesPaginated(params: PaginatedClientesParams) {
  const { page, pageSize, search } = params;
  const { currentEmpresaId } = useEmpresaScope();

  return useQuery({
    queryKey: queryKeys.clientes.externosPaginados(currentEmpresaId, page, pageSize, search),
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const result = await fetchExternalData<Cliente>({
        tabela: 'clientes',
        page,
        limit: pageSize,
        search,
      });

      if (isExternalDataNotConfigured(result)) {
        const fallback = await fetchClientesFromLocal(currentEmpresaId);
        let data = fallback.data;
        if (search) {
          const needle = search.toLowerCase();
          data = data.filter(
            (c) =>
              (c.razao_social ?? '').toLowerCase().includes(needle) ||
              ((c.nome_fantasia ?? '') as string).toLowerCase().includes(needle) ||
              ((c.cnpj_cpf ?? '') as string).includes(needle)
          );
        }
        return { data: data as unknown as Cliente[], totalCount: data.length, totalPages: 1 };
      }

      return {
        data: (result.data || []) as Cliente[],
        totalCount: result.total || 0,
        totalPages: result.total_pages || 0,
      };
    },
    staleTime: STALE_TIMES.config,
    // Paginar mantém a página atual na tela ("Atualizando…") em vez de trocar
    // a tabela pelo skeleton; só dentro da mesma empresa (E-044).
    meta: { escopo: currentEmpresaId },
    placeholderData: manterPaginaAnterior(currentEmpresaId),
  });
}

export interface PaginatedFornecedoresParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  estado?: string;
}

export function useFornecedoresPaginated(params: PaginatedFornecedoresParams) {
  const { page, pageSize, search } = params;
  const { currentEmpresaId } = useEmpresaScope();

  return useQuery({
    queryKey: queryKeys.fornecedores.externosPaginados(currentEmpresaId, page, pageSize, search),
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const result = await fetchExternalData<Fornecedor>({
        tabela: 'fornecedores',
        page,
        limit: pageSize,
        search,
      });

      if (isExternalDataNotConfigured(result)) {
        const fallback = await fetchFornecedoresFromLocal(currentEmpresaId);
        let data = fallback.data;
        if (search) {
          const needle = search.toLowerCase();
          data = data.filter(
            (c) =>
              (c.razao_social ?? '').toLowerCase().includes(needle) ||
              ((c.nome_fantasia ?? '') as string).toLowerCase().includes(needle) ||
              ((c.cnpj_cpf ?? '') as string).includes(needle)
          );
        }
        return { data: data as unknown as Fornecedor[], totalCount: data.length, totalPages: 1 };
      }

      return {
        data: (result.data || []) as Fornecedor[],
        totalCount: result.total || 0,
        totalPages: result.total_pages || 0,
      };
    },
    staleTime: STALE_TIMES.config,
    // Paginar mantém a página atual na tela ("Atualizando…") em vez de trocar
    // a tabela pelo skeleton; só dentro da mesma empresa (E-044).
    meta: { escopo: currentEmpresaId },
    placeholderData: manterPaginaAnterior(currentEmpresaId),
  });
}
