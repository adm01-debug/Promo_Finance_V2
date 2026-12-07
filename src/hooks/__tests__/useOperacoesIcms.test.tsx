/**
 * Testes: useOperacoesIcms (histórico de operações ICMS/ST/DIFAL).
 * Garante filtro por empresa, filtros opcionais, ordenação, paginação por range
 * e que sem empresa nenhuma consulta é feita.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom, chamadas } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  chamadas: [] as { metodo: string; args: unknown[] }[],
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom },
}));

import { useOperacoesIcms } from '../useOperacoesIcms';

function montaCliente(resultado: { data: unknown; error: unknown; count: number | null }) {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'gte', 'lte', 'order']) {
    builder[metodo] = (...args: unknown[]) => {
      chamadas.push({ metodo, args });
      return builder;
    };
  }
  builder.range = (...args: unknown[]) => {
    chamadas.push({ metodo: 'range', args });
    return Promise.resolve(resultado);
  };
  mockFrom.mockImplementation(() => builder);
}

function render(
  empresaId: string | null,
  filtros: Parameters<typeof useOperacoesIcms>[1],
  pagina = 1,
  tamanho = 20
) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  return renderHook(() => useOperacoesIcms(empresaId, filtros, pagina, tamanho), { wrapper });
}

const linha = {
  id: 'op-1',
  data_operacao: '2026-03-10',
  uf_origem: 'SP',
  uf_destino: 'RJ',
  ncm: '49019900',
  cfop: '6102',
  valor_operacao: 1000,
  icms_operacao_propria: 120,
  icms_st: 30,
  difal: 10,
  fcp: 2,
  valor_total_icms: 162,
};

describe('useOperacoesIcms', () => {
  beforeEach(() => {
    chamadas.length = 0;
    mockFrom.mockReset();
  });

  it('filtra por empresa, ordena por data desc e pagina por range', async () => {
    montaCliente({ data: [linha], error: null, count: 41 });
    const { result } = render('emp-1', {}, 3, 20);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockFrom).toHaveBeenCalledWith('operacoes_icms');
    expect(chamadas.find((c) => c.metodo === 'eq')?.args).toEqual(['empresa_id', 'emp-1']);
    expect(chamadas.find((c) => c.metodo === 'order')?.args).toEqual([
      'data_operacao',
      { ascending: false },
    ]);
    expect(chamadas.find((c) => c.metodo === 'range')?.args).toEqual([40, 59]);
    expect(result.current.data).toEqual({ linhas: [linha], total: 41 });
  });

  it('aplica filtros de UF e período e ordenação ascendente', async () => {
    montaCliente({ data: [], error: null, count: 0 });
    const { result } = render('emp-1', {
      ufOrigem: 'SP',
      ufDestino: 'RJ',
      dataDe: '2026-01-01',
      dataAte: '2026-03-31',
      ordem: 'asc',
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const eqs = chamadas.filter((c) => c.metodo === 'eq').map((c) => c.args);
    expect(eqs).toContainEqual(['uf_origem', 'SP']);
    expect(eqs).toContainEqual(['uf_destino', 'RJ']);
    expect(chamadas.find((c) => c.metodo === 'gte')?.args).toEqual(['data_operacao', '2026-01-01']);
    expect(chamadas.find((c) => c.metodo === 'lte')?.args).toEqual(['data_operacao', '2026-03-31']);
    expect(chamadas.find((c) => c.metodo === 'order')?.args).toEqual([
      'data_operacao',
      { ascending: true },
    ]);
    expect(result.current.data).toEqual({ linhas: [], total: 0 });
  });

  it('propaga o erro do banco', async () => {
    montaCliente({ data: null, error: new Error('permissão negada'), count: null });
    const { result } = render('emp-1', {});

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe('permissão negada');
  });

  it('não consulta sem empresa selecionada', () => {
    montaCliente({ data: [], error: null, count: 0 });
    const { result } = render(null, {});

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
