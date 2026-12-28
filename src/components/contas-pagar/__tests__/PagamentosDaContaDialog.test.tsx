import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockLista, mockPedir } = vi.hoisted(() => ({ mockLista: vi.fn(), mockPedir: vi.fn() }));
vi.mock('@/hooks/useDesfazerPagamento', () => ({
  usePagamentosDaConta: () => mockLista(),
  usePedirDesfazer: () => ({ mutate: mockPedir, isPending: false }),
}));

import { PagamentosDaContaDialog } from '../PagamentosDaContaDialog';

const pago = {
  id: 'm1',
  valor: 1000,
  data: '2026-12-20',
  origem: 'manual',
  desfeito: false,
  impedimento: null,
  contrario: null,
  pedido: null,
};
const abrir = (p: object) => {
  mockLista.mockReturnValue({ data: [{ ...pago, ...p }], isPending: false, isError: false });
  render(
    <MemoryRouter>
      <PagamentosDaContaDialog
        conta={{ id: 'c1', descricao: 'Aluguel' }}
        open
        onOpenChange={() => {}}
      />
    </MemoryRouter>
  );
};

describe('PagamentosDaContaDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pede para desfazer só com o motivo escrito', async () => {
    abrir({});
    await userEvent.click(screen.getByRole('button', { name: 'Pedir para desfazer' }));
    const enviar = screen.getByRole('button', { name: 'Enviar pedido' });
    expect(enviar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Motivo para desfazer'), 'valor errado');
    await userEvent.click(enviar);
    expect(mockPedir.mock.calls[0][0]).toEqual({ movimentacaoId: 'm1', motivo: 'valor errado' });
  });

  it('desfeito: mostra os dois lançamentos e nenhum botão', () => {
    abrir({
      desfeito: true,
      impedimento: { codigo: 'ja_desfeito', motivo: 'Este pagamento já foi desfeito.', rota: null },
      contrario: { id: 'm2', valor: 1000, data: '2026-12-20', registrado_em: '' },
    });
    expect(screen.getByText('Desfeito')).toBeInTheDocument();
    expect(screen.getByText(/Lançamento contrário/)).toHaveTextContent('1.000,00');
    expect(screen.queryByRole('button', { name: 'Pedir para desfazer' })).not.toBeInTheDocument();
  });

  it('o que fica de fora mostra o caminho certo', () => {
    abrir({
      impedimento: { codigo: 'conciliado', motivo: 'Está conciliado.', rota: '/conciliacao' },
    });
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', '/conciliacao');
    expect(screen.queryByRole('button', { name: 'Pedir para desfazer' })).not.toBeInTheDocument();
  });

  it('com pedido em aberto, não pede de novo', () => {
    abrir({ pedido: { id: 'p1', status: 'pendente', motivo: 'valor errado' } });
    expect(screen.getByText('Aguardando confirmação')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pedir para desfazer' })).not.toBeInTheDocument();
  });
});
