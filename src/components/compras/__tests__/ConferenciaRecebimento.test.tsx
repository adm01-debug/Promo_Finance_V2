/**
 * DD-136 — o painel de conferência liga a regra à tela: mostra o resultado, o
 * valor que pode ser pago e devolve o resultado para o diálogo do pedido.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConferenciaRecebimento } from '../ConferenciaRecebimento';

const itens = [
  { id: 'a', descricao: 'Caneca', quantidade: 10, valorUnitario: 20, valorTotal: 200 },
];

describe('ConferenciaRecebimento', () => {
  it('mostra aprovado e o valor que pode ser pago com os dados do pedido', () => {
    const onResultado = vi.fn();
    render(<ConferenciaRecebimento itens={itens} dataPrevista={null} onResultado={onResultado} />);
    expect(screen.getByText('Aprovado — pode pagar')).toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade recebida de Caneca')).toHaveValue(10);
    expect(onResultado).toHaveBeenLastCalledWith(
      expect.objectContaining({ resultado: 'aprovado', valorAPagar: 200 })
    );
  });
});
