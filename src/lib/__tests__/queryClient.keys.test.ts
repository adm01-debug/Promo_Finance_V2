import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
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
