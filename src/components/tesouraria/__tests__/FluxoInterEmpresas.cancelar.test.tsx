import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FluxoInterEmpresas } from '@/components/tesouraria/FluxoInterEmpresas';

const { mutate } = vi.hoisted(() => ({ mutate: vi.fn() }));

vi.mock('@/hooks/useFinancialData', () => ({
  useEmpresas: () => ({ data: [], isLoading: false }),
  useContasBancarias: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/hooks/useFinancialOperations', () => ({
  useCancelTransferencia: () => ({ mutate, isPending: false }),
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

describe('FluxoInterEmpresas: cancelar transferência', () => {
  beforeEach(() => vi.clearAllMocks());

  it('só oferece cancelar a que está ativa e pede confirmação antes', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <FluxoInterEmpresas />
      </QueryClientProvider>
    );
    await waitFor(() => expect(screen.getByText('Aporte')).toBeTruthy());
    expect(screen.getByText('Cancelada')).toBeTruthy();

    const botoes = screen.getAllByRole('button', { name: 'Cancelar' });
    expect(botoes).toHaveLength(1);
    fireEvent.click(botoes[0]!);
    expect(mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar transferência' }));
    expect(mutate).toHaveBeenCalledWith('tr-1', expect.anything());
  });
});
