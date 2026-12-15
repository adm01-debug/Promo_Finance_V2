import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: fromMock } }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { executarLoteComSessao } from '../useSessoesConciliacao';

const sessao = {
  empresaId: 'emp-1',
  contaBancariaId: 'cb-1',
  datas: [new Date(2026, 6, 3), new Date(2026, 6, 8)],
};

function mockTabela() {
  const insert = vi.fn();
  const update = vi.fn();
  const eqs: Array<[string, unknown]> = [];
  const updateChain = {
    eq: vi.fn((col: string, val: unknown) => {
      eqs.push([col, val]);
      return eqs.length % 2 === 0 ? Promise.resolve({ data: null, error: null }) : updateChain;
    }),
  };
  update.mockReturnValue(updateChain);
  insert.mockReturnValue({
    select: () => ({
      single: () => Promise.resolve({ data: { id: 'sess-1' }, error: null }),
    }),
  });
  fromMock.mockReturnValue({ insert, update });
  return { insert, update, eqs };
}

describe('executarLoteComSessao', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('abre a sessão, executa e fecha como finalizada com o total', async () => {
    const { insert, update, eqs } = mockTabela();
    const aoFechar = vi.fn();
    const r = await executarLoteComSessao({
      sessao,
      executar: async () => ({ auto: 3 }),
      totalDe: (x) => x.auto,
      aoFechar,
    });
    expect(r).toEqual({ auto: 3 });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        empresa_id: 'emp-1',
        conta_bancaria_id: 'cb-1',
        periodo_inicio: '2026-07-03',
        periodo_fim: '2026-07-08',
        status: 'aberta',
      })
    );
    expect(update).toHaveBeenCalledWith({ status: 'finalizada', total_conciliados: 3 });
    expect(eqs).toEqual([
      ['id', 'sess-1'],
      ['status', 'aberta'],
    ]);
    expect(aoFechar).toHaveBeenCalled();
  });

  it('cancela a sessão e repropaga o erro quando o lote falha', async () => {
    const { update } = mockTabela();
    await expect(
      executarLoteComSessao({
        sessao,
        executar: async () => {
          throw new Error('boom');
        },
        totalDe: () => 0,
      })
    ).rejects.toThrow('boom');
    expect(update).toHaveBeenCalledWith({ status: 'cancelada', total_conciliados: 0 });
  });

  it('sem sessão apenas executa', async () => {
    const r = await executarLoteComSessao({
      sessao: null,
      executar: async () => 7,
      totalDe: (x) => x,
    });
    expect(r).toBe(7);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('falha ao abrir a sessão não altera o resultado do lote', async () => {
    fromMock.mockImplementation(() => {
      throw new Error('tabela indisponível');
    });
    const r = await executarLoteComSessao({
      sessao,
      executar: async () => 'ok',
      totalDe: () => 1,
    });
    expect(r).toBe('ok');
  });
});
