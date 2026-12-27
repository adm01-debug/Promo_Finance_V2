import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';

const { mockPedidos, mockDecidir } = vi.hoisted(() => ({
  mockPedidos: vi.fn(),
  mockDecidir: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'eu' } }) }));
vi.mock('@/hooks/useDesfazerPagamento', () => ({
  usePedidosDesfazer: () => mockPedidos(),
  useDecidirDesfazer: () => ({ mutate: mockDecidir, isPending: false }),
}));

import { PedidosDesfazerPagamento } from '../PedidosDesfazerPagamento';

const abrir = (pedido_por: string) => {
  mockPedidos.mockReturnValue({
    data: [
      {
        id: 'p1',
        pedido_por,
        quem: 'Ana',
        pedido_em: '2026-12-27',
        motivo: 'valor errado',
        valor: 1000,
        conta: { descricao: 'Aluguel', fornecedor_nome: null },
      },
    ],
  });
  render(<PedidosDesfazerPagamento />);
};

describe('PedidosDesfazerPagamento', () => {
  beforeEach(() => vi.clearAllMocks());

  it('desfazer pede confirmação antes', async () => {
    abrir('outra');
    await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(mockDecidir).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Sim, desfazer' }));
    expect(mockDecidir).toHaveBeenCalledWith({ pedidoId: 'p1', confirmar: true });
  });

  it('recusar exige motivo', async () => {
    abrir('outra');
    await userEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(screen.getByRole('button', { name: 'Recusar' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Motivo da recusa'), 'está certo');
    await userEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(mockDecidir).toHaveBeenCalledWith({
      pedidoId: 'p1',
      confirmar: false,
      motivo: 'está certo',
    });
  });

  it('quem pediu só pode cancelar o próprio pedido', () => {
    abrir('eu');
    expect(screen.getByRole('button', { name: 'Cancelar meu pedido' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument();
  });

  it('sem pedido, o cartão não aparece', () => {
    mockPedidos.mockReturnValue({ data: [] });
    const { container } = render(<PedidosDesfazerPagamento />);
    expect(container).toBeEmptyDOMElement();
  });
});
