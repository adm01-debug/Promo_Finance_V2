/**
 * Testes — empresa_id nas partidas contábeis
 *
 * `20261205061000_travas_integridade_caixa_contabil` tornou
 * `partidas_contabeis.empresa_id` NOT NULL. A coluna não tem default nem
 * trigger que a preencha, e os dois caminhos de gravação (lançamento manual e
 * importação em lote) nunca a enviavam: desde 05/dez todo INSERT de partida
 * voltava 23502 e o cabeçalho ficava sem contrapartidas. O `types.ts`
 * desatualizado escondia isso do typecheck.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ParsedLancamento } from '@/lib/lancamentos-csv-importer';

type Payload = Record<string, unknown>;

const { mockFrom, mockGetUser } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockGetUser: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, auth: { getUser: mockGetUser } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { useCriarLancamento, useImportLancamentosLote } from '../useLancamentosContabeis';

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
};

/** Registra o payload de cada insert por tabela e devolve sucesso. */
function instalarMock(partidas: Payload[][]) {
  mockFrom.mockImplementation((tabela: string) => {
    if (tabela === 'partidas_contabeis') {
      return {
        insert: (p: Payload[]) => {
          partidas.push(p);
          return Promise.resolve({ data: null, error: null });
        },
      };
    }
    return {
      insert: () => ({
        select: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'l1' }, error: null }) }),
      }),
    };
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
});

describe('useCriarLancamento', () => {
  it('envia empresa_id em cada partida', async () => {
    const recebidas: Payload[][] = [];
    instalarMock(recebidas);
    const { result } = renderHook(() => useCriarLancamento(), { wrapper: wrapper() });
    await result.current.mutateAsync({
      empresa_id: 'emp-1',
      data_lancamento: '2026-12-09',
      historico: 'teste',
      partidas: [
        { conta_id: 'c1', tipo: 'D', valor: 100 },
        { conta_id: 'c2', tipo: 'C', valor: 100 },
      ],
    });
    expect(recebidas).toHaveLength(1);
    expect(recebidas[0]).toHaveLength(2);
    for (const partida of recebidas[0]) {
      expect(partida).toMatchObject({ empresa_id: 'emp-1', lancamento_id: 'l1' });
    }
  });
});

describe('useImportLancamentosLote', () => {
  it('envia empresa_id em cada partida importada', async () => {
    const recebidas: Payload[][] = [];
    instalarMock(recebidas);
    const lanc: ParsedLancamento = {
      ref: 'r1',
      data: '2026-12-09',
      historico: 'csv',
      total_debito: 50,
      total_credito: 50,
      balanceado: true,
      partidas: [
        { conta_id: 'c1', tipo: 'D', valor: 50 },
        { conta_id: 'c2', tipo: 'C', valor: 50 },
      ],
    } as unknown as ParsedLancamento;

    const { result } = renderHook(() => useImportLancamentosLote(), { wrapper: wrapper() });
    const r = await result.current.mutateAsync({ empresa_id: 'emp-2', lancamentos: [lanc] });
    expect(r.falhas).toEqual([]);
    expect(r.sucesso).toBe(1);
    expect(recebidas).toHaveLength(1);
    for (const partida of recebidas[0]) {
      expect(partida).toMatchObject({ empresa_id: 'emp-2', lancamento_id: 'l1' });
    }
  });
});
