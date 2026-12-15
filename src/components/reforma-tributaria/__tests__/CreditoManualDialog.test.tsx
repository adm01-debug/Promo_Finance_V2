import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreditoManualDialog } from '../CreditoManualDialog';

const mutate = vi.fn();

vi.mock('@/hooks/useCreditosTributarios', () => ({
  useCreditosTributarios: () => ({ criarCredito: { mutate, isPending: false } }),
}));

vi.mock('@/lib/formatters', () => ({
  formatCurrency: (v: number) => `R$ ${v.toFixed(2)}`,
  todayISOLocal: () => '2026-12-19',
}));

describe('CreditoManualDialog', () => {
  beforeEach(() => {
    mutate.mockReset();
  });

  it('calcula o credito a partir da base e da aliquota', async () => {
    const user = userEvent.setup();
    render(<CreditoManualDialog open onOpenChange={() => {}} empresaId="emp-1" />);

    await user.type(screen.getByLabelText(/^Base/), '1000');
    await user.type(screen.getByLabelText(/Alíquota/), '9.65');

    expect(screen.getByText('R$ 96.50')).toBeInTheDocument();
  });

  it('mantem Registrar desabilitado sem base e aliquota', () => {
    render(<CreditoManualDialog open onOpenChange={() => {}} empresaId="emp-1" />);
    expect(screen.getByRole('button', { name: /Registrar/i })).toBeDisabled();
  });

  it('envia o credito manual com competencia derivada da data', async () => {
    const user = userEvent.setup();
    render(<CreditoManualDialog open onOpenChange={() => {}} empresaId="emp-1" />);

    await user.type(screen.getByLabelText(/^Base/), '500');
    await user.type(screen.getByLabelText(/Alíquota/), '10');
    await user.click(screen.getByRole('button', { name: /Registrar/i }));

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(mutate.mock.calls[0][0]).toMatchObject({
      empresa_id: 'emp-1',
      tipo_tributo: 'CBS',
      tipo_credito: 'manual',
      valor_base: 500,
      aliquota: 10,
      valor_credito: 50,
      data_origem: '2026-12-19',
      competencia_origem: '2026-12',
    });
  });

  it('nao envia sem empresa selecionada', () => {
    render(<CreditoManualDialog open onOpenChange={() => {}} />);
    expect(screen.getByRole('button', { name: /Registrar/i })).toBeDisabled();
  });
});
