import { MutationCache, QueryClient, type Mutation } from '@tanstack/react-query';
import { toast } from 'sonner';

/**
 * Códigos de erro do Postgres/PostgREST que não se resolvem repetindo a consulta.
 * - `PGRST*` → erro de PostgREST (ex.: `PGRST116` = 0 linhas onde se esperava 1)
 * - `42501`  → RLS/permissão
 * - `22*`    → erro de dados (sintaxe inválida, divisão por zero)
 * - `23*`    → violação de constraint (FK, unique, check)
 */
const CODIGOS_SEM_RETRY = /^(PGRST|42501|22|23)/;

/**
 * Decide se uma falha de query deve ser repetida.
 *
 * O erro cru que os hooks lançam pode vir em três formatos diferentes:
 * - `PostgrestError` → `{ code, message, details, hint }` (sem `status`)
 * - `FunctionsHttpError` → `{ context: { status } }` (sem `status`)
 * - `Error` de fetch/RPC → `{ status }`
 * Ler só `error.status` fazia RLS (`42501`) e 4xx de Edge Function serem
 * repetidos 3× com backoff (~7s de espera por um erro definitivo).
 */
export function shouldRetryQuery(error: unknown, failureCount: number): boolean {
  const e = error as {
    status?: unknown;
    code?: unknown;
    context?: { status?: unknown } | null;
  } | null;

  const status = typeof e?.status === 'number' ? e.status : e?.context?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) return false;

  const code = typeof e?.code === 'string' ? e.code : undefined;
  if (code && CODIGOS_SEM_RETRY.test(code)) return false;

  return failureCount < 3;
}

/** Mensagem legível de um erro qualquer (Error, PostgrestError `{ message }`, string). */
function mensagemDoErro(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
  }
  if (typeof error === 'string' && error) return error;
  return 'Erro desconhecido';
}

/** Toast padrão de mutação rejeitada (E-054). */
export function toastErroPadrao(error: unknown): void {
  toast.error('Não foi possível concluir a operação', { description: mensagemDoErro(error) });
}

/**
 * `onError` global das mutações (E-054). Antes, mutação sem `onError` próprio
 * falhava em silêncio: o botão voltava ao normal e nada avisava o usuário.
 * Agora toda falha vira toast — exceto quando a mutação já trata o erro
 * (`onError` nas opções) ou declara `meta: { silenciarErroGlobal: true }`
 * (quem chama `mutateAsync` e mostra a própria mensagem no `catch`).
 *
 * Este handler NÃO enxerga o `onError` passado em `mutate(vars, { onError })`
 * nem o `try/catch` em volta de `mutateAsync`: o hook cujas telas tratam o
 * erro precisa declarar `meta: { silenciarErroGlobal: true }`, senão sai toast
 * duplicado.
 */
export function tratarErroGlobalDeMutacao(
  error: unknown,
  _variables: unknown,
  _context: unknown,
  mutation: Pick<Mutation<unknown, unknown, unknown, unknown>, 'options' | 'meta'>
): void {
  if (mutation.options.onError) return;
  if (mutation.meta?.silenciarErroGlobal) return;
  toastErroPadrao(error);
}

/**
 * `placeholderData` das listas paginadas (E-044): mantém a página anterior na
 * tela enquanto a próxima carrega (`isPlaceholderData` = "atualizando"), mas
 * só dentro do mesmo escopo (a empresa, ou a tabela consultada). A query
 * declara `meta: { escopo }` com o mesmo valor; trocar de empresa nunca
 * exibe, nem por um instante, a lista da empresa anterior.
 */
export function manterPaginaAnterior(escopo: unknown) {
  return <T>(
    previousData: T | undefined,
    previousQuery?: { meta?: Record<string, unknown> } | undefined
  ): T | undefined => (previousQuery?.meta?.escopo === escopo ? previousData : undefined);
}

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({ onError: tratarErroGlobalDeMutacao }),
  defaultOptions: {
    queries: {
      // Dados são considerados frescos por 2 minutos
      staleTime: 2 * 60 * 1000,
      // Cache é mantido por 10 minutos após a última referência
      gcTime: 10 * 60 * 1000,
      // Retry com backoff exponencial (não repete 4xx/RLS — ver shouldRetryQuery)
      retry: (failureCount, error) => shouldRetryQuery(error, failureCount),
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      refetchOnWindowFocus: false,
      // Refetch ao remontar respeitando o staleTime: uma lista invalidada em
      // outra tela (ex.: `invalidateQueries(['contas-pagar'])` após um
      // pagamento) mostrava dados velhos ao voltar, porque a query inativa
      // remontava sem busca. Dados ainda frescos (< staleTime) não refazem
      // a chamada, então a navegação SPA continua instantânea.
      refetchOnMount: true,
      refetchOnReconnect: true,
      // structuralSharing está ativo por padrão — preserva referências e evita
      // re-renderizações desnecessárias em consumidores que usam selectors.
      //
      // Sem `placeholderData` global (E-044): o default anterior
      // `(prev) => prev` fazia toda troca de filtro exibir os dados do filtro
      // ANTERIOR com `isLoading=false`, sem nenhum sinal de carregamento.
      // Só as listas paginadas usam `keepPreviousData` (mantém a página atual
      // na tela ao paginar) e exibem `isPlaceholderData` como "atualizando".
      networkMode: 'online',
    },
    mutations: {
      // Mutação NÃO é reexecutada automaticamente. O default anterior
      // (`retry: 1`) reenviava toda mutação que falhasse — e, ao contrário do
      // predicado de `queries` acima, sem nem excluir 4xx. Como o cliente não
      // sabe se a falha ocorreu antes ou depois do efeito no servidor, o
      // reenvio de uma operação não idempotente a executa duas vezes: um
      // segundo evento de manifestação na SEFAZ, um segundo boleto no Asaas,
      // uma segunda baixa. Foi assim que a Etapa 31 flagrou dois POSTs em
      // `sefaz-manifestar` com um clique só.
      //
      // Quem precisar de reenvio deve declará-lo na própria mutação, e só
      // depois de garantir idempotência (chave de idempotência ou RPC que
      // reconheça a repetição). Falha transitória aqui vira erro na tela:
      // o usuário reenvia sabendo o que está reenviando.
      retry: false,
      networkMode: 'online',
    },
  },
});

export const STALE_TIMES = {
  // Dados que mudam raramente (10 min)
  static: 10 * 60 * 1000,
  // Dados de configuração (5 min)
  config: 5 * 60 * 1000,
  // Dados financeiros (2 min)
  financial: 2 * 60 * 1000,
  // Dados em tempo real (30 seg)
  realtime: 30 * 1000,
  // Dados de dashboard (1 min)
  dashboard: 60 * 1000,
} as const;

export const GC_TIMES = {
  // Dados estáticos ficam em cache por 30 min
  static: 30 * 60 * 1000,
  // Dados normais por 10 min
  normal: 10 * 60 * 1000,
  // Dados voláteis por 5 min
  volatile: 5 * 60 * 1000,
} as const;

/**
 * Configuração canônica por domínio de negócio.
 * Use `queryConfig('contasPagar')` para obter `{ staleTime, gcTime }` alinhados.
 *
 * Regra:
 * - `realtime` (30s / 5m): dados que precisam refletir mudanças de outros
 *   usuários rapidamente (dashboards, saldos ao vivo, alertas).
 * - `financial` (2m / 10m): default para operações CRUD financeiras.
 * - `config` (5m / 10m): configurações e preferências raramente alteradas.
 * - `static` (10m / 30m): catálogos e listas de referência (categorias,
 *   plano de contas, formas de pagamento).
 */
export const DOMAIN_QUERY_CONFIG = {
  // CRUD financeiro — comportamento default do sistema
  contasPagar: { staleTime: STALE_TIMES.financial, gcTime: GC_TIMES.normal },
  contasReceber: { staleTime: STALE_TIMES.financial, gcTime: GC_TIMES.normal },
  boletos: { staleTime: STALE_TIMES.financial, gcTime: GC_TIMES.normal },
  movimentacoes: { staleTime: STALE_TIMES.financial, gcTime: GC_TIMES.normal },
  transferencias: { staleTime: STALE_TIMES.financial, gcTime: GC_TIMES.normal },

  // Cadastros — mudam pouco
  fornecedores: { staleTime: STALE_TIMES.config, gcTime: GC_TIMES.normal },
  clientes: { staleTime: STALE_TIMES.config, gcTime: GC_TIMES.normal },

  // Realtime — dashboards, saldos, alertas
  dashboard: { staleTime: STALE_TIMES.dashboard, gcTime: GC_TIMES.volatile },
  saldos: { staleTime: STALE_TIMES.realtime, gcTime: GC_TIMES.volatile },
  alertas: { staleTime: STALE_TIMES.realtime, gcTime: GC_TIMES.volatile },
  views: { staleTime: STALE_TIMES.dashboard, gcTime: GC_TIMES.normal },

  // Catálogos estáticos
  categorias: { staleTime: STALE_TIMES.static, gcTime: GC_TIMES.static },
  formasPagamento: { staleTime: STALE_TIMES.static, gcTime: GC_TIMES.static },
  planoContas: { staleTime: STALE_TIMES.static, gcTime: GC_TIMES.static },
  centrosCusto: { staleTime: STALE_TIMES.static, gcTime: GC_TIMES.static },

  // Tributário — dados densos, mudam mensalmente
  tributario: { staleTime: STALE_TIMES.config, gcTime: GC_TIMES.normal },
  apuracoes: { staleTime: STALE_TIMES.config, gcTime: GC_TIMES.normal },
} as const satisfies Record<string, { staleTime: number; gcTime: number }>;

export type QueryDomain = keyof typeof DOMAIN_QUERY_CONFIG;

/** Retorna `{ staleTime, gcTime }` padronizado para o domínio. */
export function queryConfig(domain: QueryDomain): { staleTime: number; gcTime: number } {
  return DOMAIN_QUERY_CONFIG[domain];
}

export function createQueryOptions<T>(
  queryKey: readonly unknown[],
  queryFn: () => Promise<T>,
  options?: {
    staleTime?: number;
    gcTime?: number;
    enabled?: boolean;
    refetchInterval?: number;
    domain?: QueryDomain;
  }
) {
  const domainDefaults = options?.domain ? DOMAIN_QUERY_CONFIG[options.domain] : undefined;
  return {
    queryKey,
    queryFn,
    staleTime: options?.staleTime ?? domainDefaults?.staleTime ?? STALE_TIMES.financial,
    gcTime: options?.gcTime ?? domainDefaults?.gcTime ?? GC_TIMES.normal,
    enabled: options?.enabled,
    refetchInterval: options?.refetchInterval,
  };
}

export function batchInvalidate(client: QueryClient, queryKeys: readonly unknown[][]) {
  queryKeys.forEach((key) => {
    client.invalidateQueries({ queryKey: key });
  });
}

export function createOptimisticUpdate<TData, TVariables>(
  queryKey: readonly unknown[],
  updateFn: (oldData: TData | undefined, variables: TVariables) => TData
) {
  return {
    onMutate: async (variables: TVariables) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot previous value
      const previousData = queryClient.getQueryData<TData>(queryKey);

      // Optimistically update
      if (previousData !== undefined) {
        queryClient.setQueryData<TData>(queryKey, (old) => updateFn(old, variables));
      }

      return { previousData };
    },
    onError: (_err: unknown, _variables: TVariables, context?: { previousData?: TData }) => {
      // Rollback on error
      if (context?.previousData !== undefined) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },
    onSettled: () => {
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey });
    },
  };
}

export const queryKeys = {
  all: ['promo-finance'] as const,

  contasPagar: {
    all: () => [...queryKeys.all, 'contas-pagar'] as const,
    lists: () => [...queryKeys.contasPagar.all(), 'list'] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.contasPagar.lists(), filters] as const,
    details: () => [...queryKeys.contasPagar.all(), 'detail'] as const,
    detail: (id: string) => [...queryKeys.contasPagar.details(), id] as const,
    totals: () => [...queryKeys.contasPagar.all(), 'totals'] as const,
    overdue: () => [...queryKeys.contasPagar.all(), 'overdue'] as const,
    upcoming: (days: number) => [...queryKeys.contasPagar.all(), 'upcoming', days] as const,
  },

  contasReceber: {
    all: () => [...queryKeys.all, 'contas-receber'] as const,
    lists: () => [...queryKeys.contasReceber.all(), 'list'] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.contasReceber.lists(), filters] as const,
    details: () => [...queryKeys.contasReceber.all(), 'detail'] as const,
    detail: (id: string) => [...queryKeys.contasReceber.details(), id] as const,
    totals: () => [...queryKeys.contasReceber.all(), 'totals'] as const,
    overdue: () => [...queryKeys.contasReceber.all(), 'overdue'] as const,
    upcoming: (days: number) => [...queryKeys.contasReceber.all(), 'upcoming', days] as const,
  },

  fornecedores: {
    all: () => [...queryKeys.all, 'fornecedores'] as const,
    lists: () => [...queryKeys.fornecedores.all(), 'list'] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.fornecedores.lists(), filters] as const,
    details: () => [...queryKeys.fornecedores.all(), 'detail'] as const,
    detail: (id: string) => [...queryKeys.fornecedores.details(), id] as const,
    stats: () => [...queryKeys.fornecedores.all(), 'stats'] as const,
    search: (query: string) => [...queryKeys.fornecedores.all(), 'search', query] as const,
  },

  clientes: {
    all: () => [...queryKeys.all, 'clientes'] as const,
    lists: () => [...queryKeys.clientes.all(), 'list'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.clientes.lists(), filters] as const,
    details: () => [...queryKeys.clientes.all(), 'detail'] as const,
    detail: (id: string) => [...queryKeys.clientes.details(), id] as const,
    stats: () => [...queryKeys.clientes.all(), 'stats'] as const,
    search: (query: string) => [...queryKeys.clientes.all(), 'search', query] as const,
  },

  dashboard: {
    all: () => [...queryKeys.all, 'dashboard'] as const,
    summary: () => [...queryKeys.dashboard.all(), 'summary'] as const,
    charts: () => [...queryKeys.dashboard.all(), 'charts'] as const,
  },

  views: {
    all: () => ['views'] as const,
    saldos: (empresaId?: string) => [...queryKeys.views.all(), 'saldos-contas', empresaId] as const,
    dre: (empresaId?: string) => [...queryKeys.views.all(), 'dre-mensal', empresaId] as const,
    fluxoCaixa: (empresaId?: string) =>
      [...queryKeys.views.all(), 'fluxo-caixa', empresaId] as const,
    fluxoDiario: (empresaId?: string) =>
      [...queryKeys.views.all(), 'fluxo-caixa-diario', empresaId] as const,
    dsoAging: (empresaId?: string) => [...queryKeys.views.all(), 'dso-aging', empresaId] as const,
    gastosCentroCusto: (empresaId?: string) =>
      [...queryKeys.views.all(), 'gastos-centro-custo', empresaId] as const,
    metricasCobranca: (empresaId?: string) =>
      [...queryKeys.views.all(), 'metricas-cobranca', empresaId] as const,
    transferenciasPainel: (empresaId?: string) =>
      [...queryKeys.views.all(), 'transferencias-painel', empresaId] as const,
  },

  movimentacoes: {
    all: () => ['movimentacoes'] as const,
    list: (contaId?: string) => [...queryKeys.movimentacoes.all(), contaId] as const,
  },

  transferencias: {
    all: () => ['transferencias'] as const,
    list: (empresaId?: string) => [...queryKeys.transferencias.all(), empresaId] as const,
  },

  categorias: {
    all: () => ['categorias'] as const,
    byTipo: (tipo?: string) => [...queryKeys.categorias.all(), tipo] as const,
  },

  formasPagamento: {
    all: () => ['formas-pagamento'] as const,
  },

  planoContas: {
    all: () => ['plano-contas'] as const,
  },
} as const;

export const invalidateQueries = {
  contasPagar: () => queryClient.invalidateQueries({ queryKey: queryKeys.contasPagar.all() }),
  contasReceber: () => queryClient.invalidateQueries({ queryKey: queryKeys.contasReceber.all() }),
  fornecedores: () => queryClient.invalidateQueries({ queryKey: queryKeys.fornecedores.all() }),
  clientes: () => queryClient.invalidateQueries({ queryKey: queryKeys.clientes.all() }),
  dashboard: () => queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all() }),
  views: () => queryClient.invalidateQueries({ queryKey: queryKeys.views.all() }),
  movimentacoes: () => queryClient.invalidateQueries({ queryKey: queryKeys.movimentacoes.all() }),
  transferencias: () => queryClient.invalidateQueries({ queryKey: queryKeys.transferencias.all() }),
  categorias: () => queryClient.invalidateQueries({ queryKey: queryKeys.categorias.all() }),
  all: () => queryClient.invalidateQueries({ queryKey: queryKeys.all }),
};
