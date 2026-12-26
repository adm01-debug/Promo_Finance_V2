import { beforeEach, describe, expect, it, vi } from 'vitest';

const LINHAS = Array.from({ length: 2345 }, (_, i) => ({
  id: `t-${i}`,
  data: '2026-09-13',
  valor: 10,
  tipo: 'receita',
}));
const { falha } = vi.hoisted(() => ({ falha: { atual: null as unknown } }));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order']) q[m] = () => q;
      q.maybeSingle = async () => ({ data: { id: 'conta-1' }, error: null });
      q.range = async (de: number, ate: number) =>
        falha.atual
          ? { data: null, error: falha.atual, count: null }
          : { data: LINHAS.slice(de, ate + 1), error: null, count: LINHAS.length };
      return q;
    },
  },
}));

const { carregarTransacoesBanco } = await import('@/lib/conciliacao-page-helpers');

beforeEach(() => {
  falha.atual = null;
});

describe('carregarTransacoesBanco', () => {
  it('lê o extrato inteiro, não só as 500 mais recentes', async () => {
    const transacoes = await carregarTransacoesBanco('conta-1', 'emp-1');
    expect(transacoes).toHaveLength(2345);
    expect(new Set(transacoes?.map((t) => t.id)).size).toBe(2345);
  });

  it('falha na leitura devolve null, não extrato vazio', async () => {
    falha.atual = { message: 'timeout' };
    expect(await carregarTransacoesBanco('conta-1', 'emp-1')).toBeNull();
  });
});
