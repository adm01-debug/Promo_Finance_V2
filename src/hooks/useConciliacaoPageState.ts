import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  INITIAL_FILTERS,
  type ConciliacaoFilterState,
} from '@/components/conciliacao/conciliacaoFiltersState';
import { carregarTransacoesBanco } from '@/lib/conciliacao-page-helpers';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { useContasBancarias, useContasPagar, useContasReceber } from '@/hooks/useFinancialData';
import type { TransacaoExtrato } from './conciliacaoPage.types';

const FILTERS_STORAGE_KEY = 'conciliacao_filters';

/** Campo do filtro → param curto na URL. */
const FILTER_PARAMS = {
  periodoInicio: 'de',
  periodoFim: 'ate',
  valorMin: 'vmin',
  valorMax: 'vmax',
  tipo: 'tipo',
  confiancaIA: 'ia',
  centroCustoId: 'cc',
} as const satisfies Record<keyof ConciliacaoFilterState, string>;

const FILTER_KEYS = Object.keys(FILTER_PARAMS) as (keyof ConciliacaoFilterState)[];
const TIPOS: readonly string[] = ['todos', 'credito', 'debito'];
const CONFIANCAS: readonly string[] = ['todos', 'alta', 'media', 'baixa'];

function isFilterState(value: unknown): value is ConciliacaoFilterState {
  if (!value || typeof value !== 'object') return false;
  const filters = value as Record<string, unknown>;
  return (
    typeof filters.periodoInicio === 'string' &&
    typeof filters.periodoFim === 'string' &&
    typeof filters.valorMin === 'string' &&
    typeof filters.valorMax === 'string' &&
    TIPOS.includes(String(filters.tipo)) &&
    CONFIANCAS.includes(String(filters.confiancaIA)) &&
    typeof filters.centroCustoId === 'string'
  );
}

/** Chave do localStorage escopada por empresa: filtro de uma não vaza para outra. */
export function conciliacaoFiltersStorageKey(empresaId: string | null | undefined) {
  return `${FILTERS_STORAGE_KEY}:${empresaId || 'todas'}`;
}

function loadSeed(empresaId: string | null | undefined): ConciliacaoFilterState {
  try {
    const saved = localStorage.getItem(conciliacaoFiltersStorageKey(empresaId));
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    return isFilterState(parsed) ? parsed : INITIAL_FILTERS;
  } catch {
    return INITIAL_FILTERS;
  }
}

/** Filtros lidos da URL, ou `null` quando a URL não traz nenhum. */
function filtersFromParams(params: URLSearchParams): ConciliacaoFilterState | null {
  if (!FILTER_KEYS.some((k) => params.has(FILTER_PARAMS[k]))) return null;
  const read = (k: keyof ConciliacaoFilterState) =>
    params.get(FILTER_PARAMS[k]) ?? INITIAL_FILTERS[k];
  const tipo = read('tipo');
  const confiancaIA = read('confiancaIA');
  return {
    periodoInicio: read('periodoInicio'),
    periodoFim: read('periodoFim'),
    valorMin: read('valorMin'),
    valorMax: read('valorMax'),
    tipo: TIPOS.includes(tipo) ? (tipo as ConciliacaoFilterState['tipo']) : INITIAL_FILTERS.tipo,
    confiancaIA: CONFIANCAS.includes(confiancaIA)
      ? (confiancaIA as ConciliacaoFilterState['confiancaIA'])
      : INITIAL_FILTERS.confiancaIA,
    centroCustoId: read('centroCustoId'),
  };
}

/** Escreve os filtros nos params; campo no valor default sai da URL. */
function writeFilters(prev: URLSearchParams, filters: ConciliacaoFilterState) {
  const params = new URLSearchParams(prev);
  for (const k of FILTER_KEYS) {
    if (filters[k] === INITIAL_FILTERS[k]) params.delete(FILTER_PARAMS[k]);
    else params.set(FILTER_PARAMS[k], filters[k]);
  }
  return params;
}

function sameFilters(a: ConciliacaoFilterState, b: ConciliacaoFilterState) {
  return FILTER_KEYS.every((k) => a[k] === b[k]);
}

/**
 * Filtros da conciliação na URL (link compartilhável, Voltar restaura o
 * filtro anterior). O localStorage — escopado por empresa — só semeia a URL
 * quando ela chega sem filtro, e ao trocar de empresa os filtros passam a
 * ser os salvos para a nova empresa.
 */
export function useFiltrosConciliacaoPersistidos(empresaId?: string | null) {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromUrl = filtersFromParams(searchParams);
  // Semente do localStorage enquanto não foi gravada na URL (só no mount).
  const [pendingSeed, setPendingSeed] = useState<ConciliacaoFilterState | null>(() => {
    if (fromUrl) return null;
    const seed = loadSeed(empresaId);
    return sameFilters(seed, INITIAL_FILTERS) ? null : seed;
  });
  const filters = fromUrl ?? pendingSeed ?? INITIAL_FILTERS;

  useEffect(() => {
    if (!pendingSeed) return;
    setSearchParams((prev) => writeFilters(prev, pendingSeed), { replace: true });
    setPendingSeed(null);
  }, [pendingSeed, setSearchParams]);

  const latestRef = useRef({ filters, setSearchParams });
  useLayoutEffect(() => {
    latestRef.current = { filters, setSearchParams };
  });

  // Troca de empresa (não a carga inicial do escopo): os filtros da empresa
  // anterior não seguem para a nova — passam a ser os salvos para ela.
  const prevEmpresaRef = useRef(empresaId);
  useEffect(() => {
    const prev = prevEmpresaRef.current;
    prevEmpresaRef.current = empresaId;
    if (!prev || prev === empresaId) return;
    const seed = loadSeed(empresaId);
    latestRef.current.setSearchParams((params) => writeFilters(params, seed), { replace: true });
  }, [empresaId]);

  const setFilters = useCallback(
    (action: SetStateAction<ConciliacaoFilterState>) => {
      const { filters: current, setSearchParams: setParams } = latestRef.current;
      const next = typeof action === 'function' ? action(current) : action;
      try {
        localStorage.setItem(conciliacaoFiltersStorageKey(empresaId), JSON.stringify(next));
      } catch {
        /* storage indisponível: a URL segue valendo */
      }
      if (sameFilters(next, current)) return;
      latestRef.current = { filters: next, setSearchParams: setParams };
      setParams((prev) => writeFilters(prev, next));
    },
    [empresaId]
  );

  return [filters, setFilters] as const;
}

export function useContaBancariaSelecionada(currentBankAccountId: string | null | undefined) {
  const [selectedBanco, setSelectedBanco] = useState(currentBankAccountId || '');
  const bancoGlobalAnterior = useRef(currentBankAccountId);

  useEffect(() => {
    const bancoAnterior = bancoGlobalAnterior.current;
    bancoGlobalAnterior.current = currentBankAccountId;

    // `undefined` significa que o filtro global ainda não foi carregado. Já
    // `null` é uma remoção explícita e deve limpar a seleção local anterior.
    if (currentBankAccountId === undefined || bancoAnterior === currentBankAccountId) return;

    setSelectedBanco(currentBankAccountId ?? '');
  }, [currentBankAccountId]);

  return [selectedBanco, setSelectedBanco] as const;
}

type TransacoesUpdater = TransacaoExtrato[] | ((prev: TransacaoExtrato[]) => TransacaoExtrato[]);

/**
 * Busca as transações bancárias da conta selecionada via TanStack Query.
 *
 * Antes (E-016), isso era `useEffect` + `useState` local: `setTransacoes([])`
 * disparava antes do fetch terminar, então a tela piscava "Nenhuma transação
 * encontrada" a cada troca de conta — mesmo quando a conta tinha centenas de
 * transações — e uma falha na busca deixava a lista vazia sem sinalizar erro.
 * `useQuery` chaveado por `selectedBanco` resolve as duas coisas: expõe
 * `isLoading`/`isFetching`/`isError` para a tela distinguir carregando, vazio
 * real e erro, e cada conta bancária tem seu próprio cache — trocar de conta
 * não herda dados da conta anterior.
 */
export function useTransacoesBancariasSelecionadas(selectedBanco: string) {
  const queryClient = useQueryClient();
  const { currentEmpresaId: empresaId } = useEmpresaScope();
  // Empresa na chave e na consulta (E-052): conta de outra empresa não lista.
  const queryKey = ['conciliacao', 'transacoes-banco', empresaId ?? null, selectedBanco] as const;

  const query = useQuery<TransacaoExtrato[]>({
    queryKey,
    queryFn: async () => {
      const rows = await carregarTransacoesBanco(selectedBanco, empresaId);
      // `carregarTransacoesBanco` já notifica o erro (toast) e retorna `null`
      // em vez de lançar. Relançamos aqui para que `useQuery` marque
      // `isError` — sem isso a tela nunca distingue erro de lista vazia.
      if (rows === null) {
        throw new Error('Erro ao carregar transações bancárias');
      }
      return rows;
    },
    enabled: !!selectedBanco && !!empresaId,
    // Opt-out do `placeholderData: previousData` global (queryClient.ts): aqui
    // trocar de conta deve mostrar o estado de carregamento, não a lista da
    // conta anterior enquanto a nova busca termina.
    placeholderData: undefined,
  });

  const setTransacoes = useCallback(
    (updater: TransacoesUpdater) => {
      queryClient.setQueryData<TransacaoExtrato[]>(queryKey, (prev) => {
        const base = prev ?? [];
        return typeof updater === 'function' ? updater(base) : updater;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- queryKey é derivada de selectedBanco, já listado
    [queryClient, selectedBanco]
  );

  return {
    transacoes: query.data ?? [],
    setTransacoes,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Dados da empresa ativa usados pela conciliação (E-052): contas bancárias e
 * os lançamentos candidatos a casamento vinham de todas as empresas — um
 * extrato de A podia ser conciliado contra título de B. Sem empresa ativa,
 * nenhuma dessas listas é buscada.
 */
export function useDadosConciliacaoDaEmpresa() {
  const { currentEmpresaId } = useEmpresaScope();
  const escopo = [currentEmpresaId ?? undefined, { enabled: !!currentEmpresaId }] as const;
  const contasBancariasQuery = useContasBancarias(...escopo);
  const pagarQuery = useContasPagar(...escopo);
  const receberQuery = useContasReceber(...escopo);
  return {
    currentEmpresaId,
    contasBancarias: contasBancariasQuery.data,
    contasPagar: pagarQuery.data?.rows ?? [],
    contasReceber: receberQuery.data?.rows ?? [],
    consultasBase: [contasBancariasQuery, pagarQuery, receberQuery],
  };
}
