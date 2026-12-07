import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mutateCriar = vi.fn();
const mutateAtualizar = vi.fn();
const mutateExcluir = vi.fn();
let estadoRegras: { data: unknown[]; isLoading: boolean; isError: boolean; error: unknown } = {
  data: [],
  isLoading: false,
  isError: false,
  error: null,
};

vi.mock('@/hooks/financial/useRegrasRoteamento', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/hooks/financial/useRegrasRoteamento')>();
  return {
    ...original,
    useRegrasRoteamento: () => estadoRegras,
    useCreateRegraRoteamento: () => ({ mutate: mutateCriar, isPending: false }),
    useUpdateRegraRoteamento: () => ({ mutate: mutateAtualizar, isPending: false }),
    useDeleteRegraRoteamento: () => ({ mutate: mutateExcluir, isPending: false }),
  };
});

vi.mock('@/hooks/useOptimizedQueries', () => ({
  useEmpresas: () => ({
    data: [
      {
        id: 'emp-1',
        razao_social: 'Promo Brindes LTDA',
        nome_fantasia: 'Promo Brindes',
        cnpj: '12.345.678/0001-90',
      },
    ],
  }),
  useContasBancariasSelect: () => ({
    data: [{ id: 'cb-1', banco: 'Itaú', agencia: '1234', conta: '56789', empresa_id: 'emp-1' }],
  }),
}));

// Imports (após os mocks)
import { RegrasRoteamentoTab } from '../RegrasRoteamentoTab';

function regra(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    empresa_id: 'emp-1',
    nome: 'Roteamento por UF SP/RJ',
    condicoes: [{ campo: 'uf', operador: 'in', valor: ['SP', 'RJ'] }],
    conta_bancaria_id: 'cb-1',
    prioridade: 2,
    ativo: true,
    created_at: '2026-07-28T16:25:57.220Z',
    updated_at: '2026-07-28T16:25:57.220Z',
    ...overrides,
  };
}

describe('RegrasRoteamentoTab', () => {
  beforeEach(() => {
    mutateCriar.mockReset();
    mutateAtualizar.mockReset();
    mutateExcluir.mockReset();
    estadoRegras = { data: [], isLoading: false, isError: false, error: null };
  });

  it('mostra a regra real com empresa, conta de destino e condição do banco', () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRoteamentoTab />);

    expect(screen.getByText('Roteamento por UF SP/RJ')).toBeInTheDocument();
    expect(screen.getByText('Promo Brindes · 12.345.678/0001-90')).toBeInTheDocument();
    expect(screen.getByText('Itaú — 1234-56789')).toBeInTheDocument();
    expect(screen.getByText('UF em SP, RJ')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    // Nenhum dado inventado da versão anterior
    expect(screen.queryByText(/Quantum Sentinel/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Nubank PJ/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Validação Alpha/)).not.toBeInTheDocument();
  });

  it('acusa regra sem conta de destino', () => {
    estadoRegras = {
      data: [regra({ conta_bancaria_id: null })],
      isLoading: false,
      isError: false,
      error: null,
    };
    render(<RegrasRoteamentoTab />);

    expect(screen.getByText('sem conta de destino')).toBeInTheDocument();
    const cardSemConta = screen.getByText('Sem conta de destino').parentElement;
    expect(cardSemConta).toHaveTextContent('1');
  });

  it('persiste o liga/desliga da regra', async () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRoteamentoTab />);

    await userEvent.click(
      screen.getByRole('switch', { name: 'Ativar regra Roteamento por UF SP/RJ' })
    );

    expect(mutateAtualizar).toHaveBeenCalledWith({ id: 'r1', ativo: false });
  });

  it('pede confirmação antes de excluir', async () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRoteamentoTab />);

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover regra Roteamento por UF SP/RJ' })
    );

    expect(mutateExcluir).not.toHaveBeenCalled();
    expect(screen.getByText('Excluir regra de roteamento?')).toBeInTheDocument();
  });

  it('mostra erro de carregamento em vez de lista vazia', () => {
    estadoRegras = {
      data: [],
      isLoading: false,
      isError: true,
      error: new Error('permission denied'),
    };
    render(<RegrasRoteamentoTab />);

    expect(
      screen.getByText(/Não foi possível carregar as regras de roteamento: permission denied/)
    ).toBeInTheDocument();
  });

  it('mostra estado vazio quando a empresa não tem regra', () => {
    render(<RegrasRoteamentoTab />);

    expect(screen.getByText('Nenhuma regra de roteamento configurada.')).toBeInTheDocument();
    expect(screen.getByText('Clique para criar a primeira regra')).toBeInTheDocument();
  });
});
