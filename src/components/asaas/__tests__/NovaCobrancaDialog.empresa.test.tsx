import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockCriar, mockEmUso } = vi.hoisted(() => ({ mockCriar: vi.fn(), mockEmUso: vi.fn() }));
vi.mock('@/hooks/useAsaas', () => ({
  useAsaas: () => ({
    customers: [],
    criarCliente: { mutateAsync: vi.fn(), isPending: false },
    criarCobranca: { mutateAsync: mockCriar, isPending: false },
  }),
}));
vi.mock('@/hooks/useEmpresaEmUso', () => ({ useEmpresaEmUso: () => mockEmUso() }));
vi.mock('@/integrations/supabase/client', () => {
  const q = {
    select: () => q,
    eq: () => q,
    in: () => q,
    order: () => Promise.resolve({ data: [], error: null }),
  };
  return { supabase: { from: () => q } };
});
// O formulário tem muitos campos; aqui importa só o que acontece ao emitir.
vi.mock('../NovaCobrancaDialogVincularContaReceber', () => ({
  NovaCobrancaDialogVincularContaReceber: (p: {
    setCustomerId: (v: string) => void;
    setValor: (v: string) => void;
    setVencimento: (v: string) => void;
    handleCriarCobranca: () => void;
  }) => (
    <>
      <button
        onClick={() => {
          p.setCustomerId('cus_1');
          p.setValor('150');
          p.setVencimento('2099-01-10');
        }}
      >
        preencher
      </button>
      <button onClick={p.handleCriarCobranca}>Emitir Cobrança</button>
    </>
  ),
}));

import { NovaCobrancaDialog } from '../NovaCobrancaDialog';

const brasil = { id: 'b', nome: 'Brasil Marcas', cnpj: '36.835.552/0001-67' };
const promo = { id: 'p', nome: 'Matriz', cnpj: '00.000.000/0001-00' };

const emitir = async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NovaCobrancaDialog open onOpenChange={() => {}} empresaId="p" />
    </QueryClientProvider>
  );
  await userEvent.click(screen.getByText('preencher'));
  await userEvent.click(screen.getByText('Emitir Cobrança'));
};

describe('NovaCobrancaDialog — por qual empresa', () => {
  beforeEach(() => vi.clearAllMocks());

  it('com mais de uma, mostra a empresa e só emite depois de confirmar', async () => {
    mockEmUso.mockReturnValue({ empresa: promo, opcoes: [brasil, promo], temEscolha: true });
    await emitir();

    expect(await screen.findByText('Emitir a cobrança por Matriz?')).toBeInTheDocument();
    expect(document.body.textContent).toContain('CNPJ 00.000.000/0001-00');
    expect(document.body.textContent).not.toContain('Brasil Marcas');
    expect(mockCriar).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Sim, por Matriz' }));
    await waitFor(() =>
      expect(mockCriar).toHaveBeenCalledWith(
        expect.objectContaining({ empresa_id: 'p', valor: 150 })
      )
    );
  });

  it('com uma só, emite direto como antes', async () => {
    mockEmUso.mockReturnValue({ empresa: promo, opcoes: [promo], temEscolha: false });
    await emitir();

    await waitFor(() => expect(mockCriar).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/por Matriz\?/)).not.toBeInTheDocument();
  });
});
