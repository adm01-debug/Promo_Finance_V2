/**
 * Fábrica única de queryKeys do TanStack Query (E-049).
 *
 * Por que existe:
 * - a mesma entidade era cacheada sob raízes diferentes (`['centros_custo']`
 *   vs `['centros-custo']` vs `['centros-custo-min']`), e a invalidação de uma
 *   não alcançava as outras (E-047);
 * - projeções diferentes da mesma tabela dividiam a mesma chave
 *   (`['empresas']` com 5 colunas no prefetch e com `*` em `useEmpresas`), e
 *   o cache servia objetos sem campos por até 10 min (E-046);
 * - o prefetch do boot usava chaves que nenhum consumidor lia (E-049).
 *
 * Regras:
 * 1. Cada domínio tem `all()` = raiz. Invalidar pela raiz alcança todas as
 *    projeções e escopos do domínio.
 * 2. Raiz multi-tenant recebe o escopo de empresa (`empresaId` ou `'all'`),
 *    que entra na chave: trocar de empresa nunca reaproveita o cache.
 * 3. Projeções diferentes (colunas, ordenação, inativos) ganham um segmento
 *    próprio logo após a raiz.
 * 4. Nada de `queryKey: [...]` literal nos arquivos migrados: a regra
 *    `local/no-literal-query-key` (eslint.config.js) recusa.
 */

/** Escopo de empresa na chave: um id, `'all'` ou ausente (= `'all'`). */
export type EscopoChave = string | null | undefined;

const escopo = (empresaId: EscopoChave): string => empresaId || 'all';

export const queryKeys = {
  empresas: {
    all: () => ['empresas'] as const,
    /** Projeção mínima (id, razão social, nome fantasia, cnpj, ativo) — selects e prefetch. */
    min: () => ['empresas', 'min'] as const,
    /** `select('*')` das ativas — telas que precisam de todos os campos. */
    full: () => ['empresas', 'full'] as const,
    /** Cadastro de empresas (inclui inativas quando pedido). */
    gestao: (includeInactive?: boolean) => ['empresas', 'gestao', !!includeInactive] as const,
    /** RBT12 mais recente por empresa, derivado de `regimes_simulados`. */
    rbt12: () => ['empresas', 'rbt12'] as const,
    margem: () => ['empresas', 'margem'] as const,
  },

  centrosCusto: {
    all: () => ['centros-custo'] as const,
    /** Ativos ordenados por nome (`useFinancialData().useCentrosCusto`). */
    list: (empresaId?: EscopoChave) => ['centros-custo', 'list', escopo(empresaId)] as const,
    /** Ativos ordenados por código (cadastro de centros de custo). */
    porCodigo: (empresaId?: EscopoChave) =>
      ['centros-custo', 'por-codigo', escopo(empresaId)] as const,
    /** Inclui inativos (tela de gestão). */
    todos: () => ['centros-custo', 'todos'] as const,
    /** Projeção para selects (id, nome, codigo). */
    select: () => ['centros-custo', 'select'] as const,
    /** Projeção mínima (id, nome); `incluiInativos` também traz os desativados. */
    min: (incluiInativos = false) => ['centros-custo', 'min', incluiInativos] as const,
  },

  contasBancarias: {
    all: () => ['contas-bancarias'] as const,
    /** Contas ativas com empresa e regras de roteamento. */
    list: (empresaId?: EscopoChave) => ['contas-bancarias', 'list', escopo(empresaId)] as const,
    /** Projeção para selects. */
    select: () => ['contas-bancarias', 'select'] as const,
  },

  regrasRoteamento: {
    all: () => ['regras-roteamento'] as const,
    /** Regras de `regras_roteamento_financeiro` ordenadas por prioridade (aba Roteamento). */
    list: (empresaId?: EscopoChave) => ['regras-roteamento', 'list', escopo(empresaId)] as const,
  },

  riskRules: {
    all: () => ['risk-rules'] as const,
    /** Regras de risco da empresa (`risk_rules`, aba Risco em Configurações). */
    list: (empresaId?: EscopoChave) => ['risk-rules', 'list', escopo(empresaId)] as const,
  },

  regrasDuplicidade: {
    all: () => ['regras-duplicidade'] as const,
    /** Regras de bloqueio de duplicidade da empresa (`regras_duplicidade`, aba Anti-Duplicidade). */
    list: (empresaId?: EscopoChave) => ['regras-duplicidade', 'list', escopo(empresaId)] as const,
    /** Configuração antiga ativa (`configuracoes_duplicidade`), fallback do banco. */
    configuracao: (empresaId?: EscopoChave) =>
      ['regras-duplicidade', 'configuracao', escopo(empresaId)] as const,
  },

  benchmarksSetoriais: {
    all: () => ['benchmarks-setoriais'] as const,
    /** Catálogo global `benchmarks_setoriais` (aba em Catálogos Fiscais). */
    list: () => ['benchmarks-setoriais', 'list'] as const,
  },

  beneficiosFiscais: {
    all: () => ['beneficios-fiscais'] as const,
    /** Catálogo global `beneficios_fiscais` (aba em Catálogos Fiscais). */
    list: () => ['beneficios-fiscais', 'list'] as const,
  },

  contasPagar: {
    all: () => ['contas-pagar'] as const,
    agregado: (empresaId?: EscopoChave) => ['contas-pagar', escopo(empresaId)] as const,
    paginated: (params: {
      page: number;
      pageSize: number;
      search?: string;
      status?: string;
      centroCustoId?: string;
      empresaId?: EscopoChave;
      contaBancariaId?: string;
    }) =>
      [
        'contas-pagar',
        'paginated',
        params.page,
        params.pageSize,
        params.search,
        params.status,
        params.centroCustoId,
        escopo(params.empresaId),
        params.contaBancariaId,
      ] as const,
    totais: (empresaId?: EscopoChave, centroCustoId?: string | null) =>
      ['contas-pagar', 'totais', escopo(empresaId), centroCustoId ?? null] as const,
  },

  contasReceber: {
    all: () => ['contas-receber'] as const,
    agregado: (empresaId?: EscopoChave) => ['contas-receber', escopo(empresaId)] as const,
    paginated: (params: {
      page: number;
      pageSize: number;
      search?: string;
      status?: string;
      centroCustoId?: string;
      empresaId?: EscopoChave;
      contaBancariaId?: string;
    }) =>
      [
        'contas-receber',
        'paginated',
        params.page,
        params.pageSize,
        params.search,
        params.status,
        params.centroCustoId,
        escopo(params.empresaId),
        params.contaBancariaId,
      ] as const,
    totais: (empresaId?: EscopoChave, centroCustoId?: string | null) =>
      ['contas-receber', 'totais', escopo(empresaId), centroCustoId ?? null] as const,
  },

  clientes: {
    all: () => ['clientes'] as const,
    externos: (empresaId: EscopoChave) => ['clientes', 'external', escopo(empresaId)] as const,
    externosPaginados: (empresaId: EscopoChave, page: number, pageSize: number, search?: string) =>
      ['clientes', 'paginated', 'external', escopo(empresaId), page, pageSize, search] as const,
  },

  fornecedores: {
    all: () => ['fornecedores'] as const,
    externos: (empresaId: EscopoChave) => ['fornecedores', 'external', escopo(empresaId)] as const,
    externosPaginados: (empresaId: EscopoChave, page: number, pageSize: number, search?: string) =>
      ['fornecedores', 'paginated', 'external', escopo(empresaId), page, pageSize, search] as const,
    /** Projeção para selects (id, razão social, nome fantasia). */
    select: () => ['fornecedores', 'select'] as const,
  },

  dashboard: {
    kpis: (empresaId?: EscopoChave) => ['dashboard-kpis', escopo(empresaId)] as const,
  },

  /** Raízes que só são invalidadas em bloco (sem consulta própria neste arquivo). */
  raizes: {
    dashboardKpis: () => ['dashboard-kpis'] as const,
    fluxoCaixa: () => ['fluxo-caixa'] as const,
    saldosPorBanco: () => ['saldos-por-banco'] as const,
    evolucaoMensal: () => ['evolucao-mensal'] as const,
    statusContas: () => ['status-contas'] as const,
    transacoesBancarias: () => ['transacoes-bancarias'] as const,
    conciliacao: () => ['conciliacao'] as const,
  },
} as const;
