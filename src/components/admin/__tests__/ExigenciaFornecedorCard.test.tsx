import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';

const { mockMutate, mockRegra } = vi.hoisted(() => ({ mockMutate: vi.fn(), mockRegra: vi.fn() }));
vi.mock('@/hooks/useExigenciaFornecedor', () => ({
  useExigenciaFornecedor: () => mockRegra(),
  useDefinirExigenciaFornecedor: () => ({ mutate: mockMutate, isPending: false }),
}));

import { ExigenciaFornecedorCard } from '../ExigenciaFornecedorCard';

const mudanca = {
  id: 1,
  tipo: 'isencao',
  categoria_id: 'cat1',
  ligado: true,
  motivo: null,
  quem: 'Ana Souza',
  alterado_em: '2026-12-27T12:00:00Z',
};

describe('ExigenciaFornecedorCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRegra.mockReturnValue({
      isPending: false,
      isError: false,
      refetch: vi.fn(),
      data: {
        bloqueio: false,
        categorias: [
          { id: 'cat1', nome: 'Impostos', empresa: 'Matriz', isenta: true, ultimaMudanca: mudanca },
          { id: 'cat2', nome: 'Serviços', empresa: 'Matriz', isenta: false, ultimaMudanca: null },
        ],
        historico: [mudanca],
        avisos: { quantidade: 2, valor: 9800 },
        tarifas: { quantidade: 3, valor: 87.5 },
      },
    });
  });

  it('mostra o que já saiu sem cadastro e quem mudou a lista', () => {
    render(<ExigenciaFornecedorCard />);
    expect(screen.getByText(/2 pagamento\(s\) sem cadastro/)).toHaveTextContent('9.800,00');
    expect(screen.getByText(/Tarifas bancárias pagas sem aprovação/)).toHaveTextContent('87,50');
    expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0);
    expect(screen.getByRole('switch', { name: 'Dispensar Impostos (Matriz)' })).toBeChecked();
  });

  it('o administrador dispensa outra categoria', async () => {
    render(<ExigenciaFornecedorCard />);
    await userEvent.click(screen.getByRole('switch', { name: 'Dispensar Serviços (Matriz)' }));
    expect(mockMutate).toHaveBeenCalledWith({ categoriaId: 'cat2', ligado: true });
  });

  it('ligar o bloqueio pede confirmação', async () => {
    render(<ExigenciaFornecedorCard />);
    await userEvent.click(screen.getByRole('switch', { name: 'Bloquear pagamento sem cadastro' }));
    expect(mockMutate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Ligar bloqueio' }));
    expect(mockMutate).toHaveBeenCalledWith({ ligado: true });
  });
});
