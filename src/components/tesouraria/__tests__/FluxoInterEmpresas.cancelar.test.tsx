import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FluxoInterEmpresas } from '@/components/tesouraria/FluxoInterEmpresas';

vi.mock('@/hooks/useFinancialData', () => ({
  useEmpresas: () => ({ data: [], isLoading: false }),
  useContasBancarias: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: async () => ({
            data: [
              { id: 'tr-1', descricao: 'Aporte', valor: 100, status: 'concluido' },
              { id: 'tr-2', descricao: 'Antiga', valor: 50, status: 'cancelado' },
            ],
            error: null,
          }),
        }),
      }),
    }),
  },
}));

describe('FluxoInterEmpresas: cancelamento', () => {
  // O gatilho atual apaga as movimentações ao cancelar; a tela só volta a
  // oferecer a ação quando o banco passar a estornar.
  it('não oferece cancelar enquanto o banco não estorna', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <FluxoInterEmpresas />
      </QueryClientProvider>
    );
    await waitFor(() => expect(screen.getByText('Aporte')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
  });
});
