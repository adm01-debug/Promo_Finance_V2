import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
  queryKeys,
  invalidateQueries,
  queryClient,
  queryConfig,
  createQueryOptions,
  batchInvalidate,
  createOptimisticUpdate,
  manterPaginaAnterior,
  toastErroPadrao,
  tratarErroGlobalDeMutacao,
  STALE_TIMES,
  GC_TIMES,
  DOMAIN_QUERY_CONFIG,
} from '../queryClient';

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

beforeEach(() => {
  toastError.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('queryKeys — hierarquia estável', () => {
  it('todas as chaves descendem de queryKeys.all', () => {
    expect(queryKeys.all).toEqual(['promo-finance']);
    for (const dominio of [
      'contasPagar',
      'contasReceber',
      'fornecedores',
      'clientes',
      'dashboard',
    ] as const) {
      expect(queryKeys[dominio].all()[0]).toBe('promo-finance');
    }
  });

  it('contasPagar cobre lista, detalhe, totais, atrasadas e a vencer', () => {
    const k = queryKeys.contasPagar;
    expect(k.all()).toEqual(['promo-finance', 'contas-pagar']);
    expect(k.lists()).toEqual(['promo-finance', 'contas-pagar', 'list']);
    expect(k.list({ status: 'aberta' })).toEqual([
      'promo-finance',
      'contas-pagar',
      'list',
      { status: 'aberta' },
    ]);
    expect(k.list()).toEqual(['promo-finance', 'contas-pagar', 'list', undefined]);
    expect(k.details()).toEqual(['promo-finance', 'contas-pagar', 'detail']);
    expect(k.detail('id-1')).toEqual(['promo-finance', 'contas-pagar', 'detail', 'id-1']);
    expect(k.totals()).toEqual(['promo-finance', 'contas-pagar', 'totals']);
    expect(k.overdue()).toEqual(['promo-finance', 'contas-pagar', 'overdue']);
    expect(k.upcoming(7)).toEqual(['promo-finance', 'contas-pagar', 'upcoming', 7]);
  });

  it('contasReceber espelha contasPagar com o próprio namespace', () => {
    const k = queryKeys.contasReceber;
    expect(k.all()).toEqual(['promo-finance', 'contas-receber']);
    expect(k.lists()).toEqual(['promo-finance', 'contas-receber', 'list']);
    expect(k.list({ q: 1 })).toEqual(['promo-finance', 'contas-receber', 'list', { q: 1 }]);
    expect(k.list()).toEqual(['promo-finance', 'contas-receber', 'list', undefined]);
    expect(k.details()).toEqual(['promo-finance', 'contas-receber', 'detail']);
    expect(k.detail('x')).toEqual(['promo-finance', 'contas-receber', 'detail', 'x']);
    expect(k.totals()).toEqual(['promo-finance', 'contas-receber', 'totals']);
    expect(k.overdue()).toEqual(['promo-finance', 'contas-receber', 'overdue']);
    expect(k.upcoming(30)).toEqual(['promo-finance', 'contas-receber', 'upcoming', 30]);
  });

  it('fornecedores e clientes têm stats e busca', () => {
    for (const [k, ns] of [
      [queryKeys.fornecedores, 'fornecedores'],
      [queryKeys.clientes, 'clientes'],
    ] as const) {
      expect(k.all()).toEqual(['promo-finance', ns]);
      expect(k.lists()).toEqual(['promo-finance', ns, 'list']);
      expect(k.list({ ativo: true })).toEqual(['promo-finance', ns, 'list', { ativo: true }]);
      expect(k.list()).toEqual(['promo-finance', ns, 'list', undefined]);
      expect(k.details()).toEqual(['promo-finance', ns, 'detail']);
      expect(k.detail('i')).toEqual(['promo-finance', ns, 'detail', 'i']);
      expect(k.stats()).toEqual(['promo-finance', ns, 'stats']);
      expect(k.search('acme')).toEqual(['promo-finance', ns, 'search', 'acme']);
    }
  });

  it('dashboard tem resumo e gráficos', () => {
    expect(queryKeys.dashboard.all()).toEqual(['promo-finance', 'dashboard']);
    expect(queryKeys.dashboard.summary()).toEqual(['promo-finance', 'dashboard', 'summary']);
    expect(queryKeys.dashboard.charts()).toEqual(['promo-finance', 'dashboard', 'charts']);
  });

  it('views levam o empresa_id como último elemento', () => {
    const v = queryKeys.views;
    expect(v.all()).toEqual(['views']);
    expect(v.saldos('e1')).toEqual(['views', 'saldos-contas', 'e1']);
    expect(v.dre('e1')).toEqual(['views', 'dre-mensal', 'e1']);
    expect(v.fluxoCaixa('e1')).toEqual(['views', 'fluxo-caixa', 'e1']);
    expect(v.fluxoDiario('e1')).toEqual(['views', 'fluxo-caixa-diario', 'e1']);
    expect(v.dsoAging('e1')).toEqual(['views', 'dso-aging', 'e1']);
    expect(v.gastosCentroCusto('e1')).toEqual(['views', 'gastos-centro-custo', 'e1']);
    expect(v.metricasCobranca('e1')).toEqual(['views', 'metricas-cobranca', 'e1']);
    expect(v.transferenciasPainel('e1')).toEqual(['views', 'transferencias-painel', 'e1']);
    // sem empresa, a chave carrega undefined (nunca omite a posição)
    expect(v.saldos()).toEqual(['views', 'saldos-contas', undefined]);
    expect(v.dre()).toEqual(['views', 'dre-mensal', undefined]);
    expect(v.fluxoCaixa()).toEqual(['views', 'fluxo-caixa', undefined]);
    expect(v.fluxoDiario()).toEqual(['views', 'fluxo-caixa-diario', undefined]);
    expect(v.dsoAging()).toEqual(['views', 'dso-aging', undefined]);
    expect(v.gastosCentroCusto()).toEqual(['views', 'gastos-centro-custo', undefined]);
    expect(v.metricasCobranca()).toEqual(['views', 'metricas-cobranca', undefined]);
    expect(v.transferenciasPainel()).toEqual(['views', 'transferencias-painel', undefined]);
  });

  it('chaves fora do namespace promo-finance ficam na própria raiz', () => {
    expect(queryKeys.movimentacoes.all()).toEqual(['movimentacoes']);
    expect(queryKeys.movimentacoes.list('c1')).toEqual(['movimentacoes', 'c1']);
    expect(queryKeys.movimentacoes.list()).toEqual(['movimentacoes', undefined]);
    expect(queryKeys.transferencias.all()).toEqual(['transferencias']);
    expect(queryKeys.transferencias.list('e1')).toEqual(['transferencias', 'e1']);
    expect(queryKeys.transferencias.list()).toEqual(['transferencias', undefined]);
    expect(queryKeys.categorias.all()).toEqual(['categorias']);
    expect(queryKeys.categorias.byTipo('despesa')).toEqual(['categorias', 'despesa']);
    expect(queryKeys.categorias.byTipo()).toEqual(['categorias', undefined]);
    expect(queryKeys.formasPagamento.all()).toEqual(['formas-pagamento']);
    expect(queryKeys.planoContas.all()).toEqual(['plano-contas']);
  });

  it('cada chamada devolve um array novo (sem compartilhar referência)', () => {
    expect(queryKeys.contasPagar.all()).not.toBe(queryKeys.contasPagar.all());
    expect(queryKeys.contasPagar.all()).toEqual(queryKeys.contasPagar.all());
  });
});

describe('invalidateQueries', () => {
  it('cada atalho invalida a raiz do próprio domínio', () => {
    const spy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
    const esperado: [keyof typeof invalidateQueries, readonly unknown[]][] = [
      ['contasPagar', queryKeys.contasPagar.all()],
      ['contasReceber', queryKeys.contasReceber.all()],
      ['fornecedores', queryKeys.fornecedores.all()],
      ['clientes', queryKeys.clientes.all()],
      ['dashboard', queryKeys.dashboard.all()],
      ['views', queryKeys.views.all()],
      ['movimentacoes', queryKeys.movimentacoes.all()],
      ['transferencias', queryKeys.transferencias.all()],
      ['categorias', queryKeys.categorias.all()],
      ['all', queryKeys.all],
    ];
    for (const [nome, chave] of esperado) {
      spy.mockClear();
      void invalidateQueries[nome]();
      expect(spy).toHaveBeenCalledWith({ queryKey: chave });
    }
    expect(Object.keys(invalidateQueries)).toHaveLength(esperado.length);
  });
});

describe('queryConfig e as tabelas de tempo', () => {
  it('devolve o par staleTime/gcTime de cada domínio', () => {
    for (const dominio of Object.keys(
      DOMAIN_QUERY_CONFIG
    ) as (keyof typeof DOMAIN_QUERY_CONFIG)[]) {
      expect(queryConfig(dominio)).toBe(DOMAIN_QUERY_CONFIG[dominio]);
      expect(queryConfig(dominio).staleTime).toBeGreaterThan(0);
      expect(queryConfig(dominio).gcTime).toBeGreaterThanOrEqual(queryConfig(dominio).staleTime);
    }
  });

  it('as faixas seguem a regra documentada: realtime < dashboard < financial < config < static', () => {
    expect(STALE_TIMES.realtime).toBeLessThan(STALE_TIMES.dashboard);
    expect(STALE_TIMES.dashboard).toBeLessThan(STALE_TIMES.financial);
    expect(STALE_TIMES.financial).toBeLessThan(STALE_TIMES.config);
    expect(STALE_TIMES.config).toBeLessThan(STALE_TIMES.static);
    expect(GC_TIMES.volatile).toBeLessThan(GC_TIMES.normal);
    expect(GC_TIMES.normal).toBeLessThan(GC_TIMES.static);
  });

  it('catálogos usam a faixa estática e saldos/alertas a de tempo real', () => {
    expect(queryConfig('planoContas')).toEqual({
      staleTime: STALE_TIMES.static,
      gcTime: GC_TIMES.static,
    });
    expect(queryConfig('saldos')).toEqual({
      staleTime: STALE_TIMES.realtime,
      gcTime: GC_TIMES.volatile,
    });
  });
});

describe('createQueryOptions', () => {
  const fn = async () => 'ok';

  it('sem opções usa a faixa financeira', () => {
    expect(createQueryOptions(['k'], fn)).toEqual({
      queryKey: ['k'],
      queryFn: fn,
      staleTime: STALE_TIMES.financial,
      gcTime: GC_TIMES.normal,
      enabled: undefined,
      refetchInterval: undefined,
    });
  });

  it('herda os tempos do domínio informado', () => {
    const o = createQueryOptions(['k'], fn, { domain: 'saldos' });
    expect(o.staleTime).toBe(STALE_TIMES.realtime);
    expect(o.gcTime).toBe(GC_TIMES.volatile);
  });

  it('staleTime e gcTime explícitos vencem o domínio', () => {
    const o = createQueryOptions(['k'], fn, { domain: 'saldos', staleTime: 1, gcTime: 2 });
    expect(o.staleTime).toBe(1);
    expect(o.gcTime).toBe(2);
  });

  it('repassa enabled e refetchInterval, inclusive enabled false', () => {
    const o = createQueryOptions(['k'], fn, { enabled: false, refetchInterval: 5000 });
    expect(o.enabled).toBe(false);
    expect(o.refetchInterval).toBe(5000);
  });

  it('staleTime zero é respeitado (não cai no default)', () => {
    expect(createQueryOptions(['k'], fn, { staleTime: 0 }).staleTime).toBe(0);
  });
});

describe('batchInvalidate', () => {
  it('invalida cada chave da lista, uma chamada por chave', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
    batchInvalidate(client, [['a'], ['b', 1]]);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenNthCalledWith(1, { queryKey: ['a'] });
    expect(spy).toHaveBeenNthCalledWith(2, { queryKey: ['b', 1] });
  });

  it('lista vazia não invalida nada', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
    batchInvalidate(client, []);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('createOptimisticUpdate', () => {
  const chave = ['otimista'] as const;

  afterEach(() => {
    queryClient.removeQueries({ queryKey: chave });
  });

  it('onMutate cancela, fotografa e aplica a atualização', async () => {
    queryClient.setQueryData(chave, { total: 10 });
    const cancel = vi.spyOn(queryClient, 'cancelQueries').mockResolvedValue(undefined);
    const upd = createOptimisticUpdate<{ total: number }, number>(chave, (old, v) => ({
      total: (old?.total ?? 0) + v,
    }));

    const ctx = await upd.onMutate(5);
    expect(cancel).toHaveBeenCalledWith({ queryKey: chave });
    expect(ctx).toEqual({ previousData: { total: 10 } });
    expect(queryClient.getQueryData(chave)).toEqual({ total: 15 });
  });

  it('onMutate não grava nada quando não havia dado em cache', async () => {
    vi.spyOn(queryClient, 'cancelQueries').mockResolvedValue(undefined);
    const updateFn = vi.fn(() => ({ total: 1 }));
    const upd = createOptimisticUpdate<{ total: number }, number>(chave, updateFn);
    const ctx = await upd.onMutate(1);
    expect(ctx).toEqual({ previousData: undefined });
    expect(updateFn).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(chave)).toBeUndefined();
  });

  it('onError restaura a foto anterior', () => {
    queryClient.setQueryData(chave, { total: 99 });
    const upd = createOptimisticUpdate<{ total: number }, number>(chave, (o) => o!);
    upd.onError(new Error('x'), 1, { previousData: { total: 10 } });
    expect(queryClient.getQueryData(chave)).toEqual({ total: 10 });
  });

  it('onError sem foto não mexe no cache', () => {
    queryClient.setQueryData(chave, { total: 99 });
    const upd = createOptimisticUpdate<{ total: number }, number>(chave, (o) => o!);
    upd.onError(new Error('x'), 1, undefined);
    upd.onError(new Error('x'), 1, {});
    expect(queryClient.getQueryData(chave)).toEqual({ total: 99 });
  });

  it('onSettled invalida a chave', () => {
    const spy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
    const upd = createOptimisticUpdate<{ total: number }, number>(chave, (o) => o!);
    upd.onSettled();
    expect(spy).toHaveBeenCalledWith({ queryKey: chave });
  });
});

describe('manterPaginaAnterior', () => {
  it('mantém a página anterior quando o escopo é o mesmo', () => {
    const manter = manterPaginaAnterior('empresa-1');
    expect(manter([1, 2], { meta: { escopo: 'empresa-1' } })).toEqual([1, 2]);
  });

  it('descarta quando o escopo mudou, está ausente ou não há query anterior', () => {
    const manter = manterPaginaAnterior('empresa-1');
    expect(manter([1, 2], { meta: { escopo: 'empresa-2' } })).toBeUndefined();
    expect(manter([1, 2], { meta: {} })).toBeUndefined();
    expect(manter([1, 2], {})).toBeUndefined();
    expect(manter([1, 2], undefined)).toBeUndefined();
  });

  it('escopo undefined só casa com query sem escopo declarado', () => {
    const manter = manterPaginaAnterior(undefined);
    expect(manter(['x'], { meta: {} })).toEqual(['x']);
    expect(manter(['x'], { meta: { escopo: 'a' } })).toBeUndefined();
  });
});

describe('toastErroPadrao e tratarErroGlobalDeMutacao', () => {
  it('extrai a mensagem de Error, de objeto com message e de string', () => {
    toastErroPadrao(new Error('quebrou'));
    toastErroPadrao({ message: 'postgrest falhou' });
    toastErroPadrao('texto solto');
    expect(toastError.mock.calls.map((c) => (c[1] as { description: string }).description)).toEqual(
      ['quebrou', 'postgrest falhou', 'texto solto']
    );
    expect(toastError.mock.calls[0][0]).toBe('Não foi possível concluir a operação');
  });

  it('cai em "Erro desconhecido" quando não há mensagem aproveitável', () => {
    for (const e of [null, undefined, {}, { message: '' }, { message: 42 }, '', 7, new Error('')]) {
      toastError.mockClear();
      toastErroPadrao(e);
      expect((toastError.mock.calls[0][1] as { description: string }).description).toBe(
        'Erro desconhecido'
      );
    }
  });

  it('o handler global avisa quando a mutação não trata o erro', () => {
    tratarErroGlobalDeMutacao(new Error('falhou'), undefined, undefined, {
      options: {},
      meta: undefined,
    } as never);
    expect(toastError).toHaveBeenCalledTimes(1);
  });

  it('cala quando a mutação tem onError próprio ou pede silêncio', () => {
    tratarErroGlobalDeMutacao(new Error('a'), undefined, undefined, {
      options: { onError: () => {} },
      meta: undefined,
    } as never);
    tratarErroGlobalDeMutacao(new Error('b'), undefined, undefined, {
      options: {},
      meta: { silenciarErroGlobal: true },
    } as never);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('meta sem a flag não silencia', () => {
    tratarErroGlobalDeMutacao(new Error('c'), undefined, undefined, {
      options: {},
      meta: { outraCoisa: true },
    } as never);
    expect(toastError).toHaveBeenCalledTimes(1);
  });
});
