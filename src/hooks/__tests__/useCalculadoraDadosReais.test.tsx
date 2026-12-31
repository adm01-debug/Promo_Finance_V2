import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { from, filtros, linhas } = vi.hoisted(() => ({
  from: vi.fn(),
  filtros: [] as unknown[][],
  linhas: {
    contas_receber: Array.from({ length: 1500 }, () => ({ status: 'pago', valor: 10 })),
    folha_pagamento: [],
    nfe_recebidas: [
      { chave_acesso: 'ok', valor_total: 100 },
      { chave_acesso: 'cancelada', valor_total: 900 },
    ],
    nfe_eventos: [{ chave_acesso: 'cancelada' }],
  } as Record<string, unknown[]>,
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));

from.mockImplementation((tabela: string) => {
  const alvo: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'or', 'not', 'in', 'gte', 'order']) {
    alvo[m] = (...args: unknown[]) => {
      filtros.push([tabela, m, ...args]);
      return alvo;
    };
  }
  // Servidor devolvendo no máximo 1.000 linhas por resposta.
  alvo.range = (de: number) =>
    Promise.resolve({
      data: linhas[tabela].slice(de, de + 1000),
      count: linhas[tabela].length,
      error: null,
    });
  return alvo;
});

const { useCalculadoraDadosReais } = await import('@/hooks/useCalculadoraDadosReais');

describe('useCalculadoraDadosReais', () => {
  it('soma todas as páginas e só compras de produção válidas', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useCalculadoraDadosReais('emp-1', true), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(result.current.data).toBeDefined());

    expect(result.current.data!.receitaBrutaAnual).toBe(15_000);
    expect(result.current.data!.creditoPisCofinsInsumos).toBe(100);
    expect(result.current.data!.amostragem.nfeRecebidas).toBe(1);
    expect(filtros).toContainEqual(['nfe_recebidas', 'eq', 'ambiente', 'producao']);
    expect(filtros).toContainEqual([
      'nfe_recebidas',
      'not',
      'manifestacao_status',
      'in',
      '(desconhecida,nao_realizada)',
    ]);
  });
});
