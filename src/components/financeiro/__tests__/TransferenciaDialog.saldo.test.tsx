/**
 * Etapa 042 — os dois diálogos de transferência precisam aplicar as mesmas
 * regras. Este (usado na Tesouraria) não recusava saldo insuficiente e o
 * banco também não barra saldo negativo (o gatilho de saldo só valida a
 * titularidade da conta), então a transferência deixava a conta negativa.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockInsert, mockToastError } = vi.hoisted(() => ({
  mockInsert: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('@/hooks/useFinancialData', () => ({
  useEmpresas: () => ({ data: [{ id: 'emp-1', razao_social: 'Promo Brindes' }] }),
  useContasBancarias: () => ({
    data: [
      {
        id: 'conta-origem',
        banco: 'Itau',
        conta: '1234',
        saldo_atual: 100,
        ativo: true,
        empresa_id: 'emp-1',
      },
      {
        id: 'conta-destino',
        banco: 'Bradesco',
        conta: '5678',
        saldo_atual: 0,
        ativo: true,
        empresa_id: 'emp-1',
      },
    ],
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({ insert: mockInsert }) },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: mockToastError, info: vi.fn(), warning: vi.fn() },
}));

import { TransferenciaDialog } from '../TransferenciaDialog';

beforeAll(() => {
  // jsdom não implementa as APIs de ponteiro usadas pelo Select do Radix
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

function renderDialogo() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <TransferenciaDialog open onOpenChange={() => {}} />
    </QueryClientProvider>
  );
}

describe('TransferenciaDialog (Tesouraria) — saldo da conta de origem', () => {
  it('recusa transferência acima do saldo e não grava nada', async () => {
    mockInsert.mockResolvedValue({ error: null });
    renderDialogo();

    const combos = screen.getAllByRole('combobox');
    // ordem no DOM: empresa, conta de origem, conta de destino
    fireEvent.click(combos[0]);
    fireEvent.click(await screen.findByRole('option', { name: 'Promo Brindes' }));
    fireEvent.click(combos[1]);
    fireEvent.click(await screen.findByRole('option', { name: 'Itau - 1234' }));
    fireEvent.click(combos[2]);
    fireEvent.click(await screen.findByRole('option', { name: 'Bradesco - 5678' }));

    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Transferência' }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(expect.stringContaining('Saldo insuficiente'));
    });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('aceita transferência dentro do saldo e grava', async () => {
    mockInsert.mockResolvedValue({ error: null });
    renderDialogo();

    const combos = screen.getAllByRole('combobox');
    fireEvent.click(combos[0]);
    fireEvent.click(await screen.findByRole('option', { name: 'Promo Brindes' }));
    fireEvent.click(combos[1]);
    fireEvent.click(await screen.findByRole('option', { name: 'Itau - 1234' }));
    fireEvent.click(combos[2]);
    fireEvent.click(await screen.findByRole('option', { name: 'Bradesco - 5678' }));

    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Transferência' }));

    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledTimes(1);
    });
  });
});
