import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useHistoricoBoletos } from '@/hooks/useHistoricoBoletos';

const selects: Array<[string, string]> = [];

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: (colunas: string) => {
        selects.push([tabela, colunas]);
        const data =
          tabela === 'boletos'
            ? [{ id: 'b-1', numero: '001', sacado_nome: 'Ana' }]
            : [
                { id: 'h-1', boleto_id: 'b-1', tipo_evento: 'envio' },
                { id: 'h-2', boleto_id: null, tipo_evento: 'envio' },
              ];
        const resposta = Promise.resolve({ data, error: null });
        return { order: () => resposta, in: () => resposta };
      },
    }),
  },
}));

describe('useHistoricoBoletos', () => {
  it('traz número e sacado sem pedir o vínculo que o banco não tem', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useHistoricoBoletos(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      expect.objectContaining({ id: 'h-1', boleto_numero: '001', sacado_nome: 'Ana' }),
    ]);
    expect(selects.every(([, colunas]) => !colunas.includes('!inner'))).toBe(true);
  });
});
