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
let auth: { currentEmpresaId: string | null; isAdminGlobal: boolean } = {
  currentEmpresaId: 'emp-1',
  isAdminGlobal: true,
};

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

vi.mock('@/hooks/financial/useRiskRules', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/hooks/financial/useRiskRules')>();
  return {
    ...original,
    useRiskRules: () => estadoRegras,
    useCreateRiskRule: () => ({ mutate: mutateCriar, isPending: false }),
    useUpdateRiskRule: () => ({ mutate: mutateAtualizar, isPending: false }),
    useDeleteRiskRule: () => ({ mutate: mutateExcluir, isPending: false }),
  };
});

// Imports (após os mocks)
import { RegrasRiscoTab } from '../RegrasRiscoTab';

function regra(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    empresa_id: 'emp-1',
    name: 'Atraso recorrente',
    description: 'Cliente com mais de 3 atrasos',
    condition: { campo: 'atrasos', operador: '>', valor: 3 },
    score_impact: -50,
    is_active: true,
    created_at: '2026-07-28T16:25:57.220Z',
    updated_at: '2026-07-30T16:25:57.220Z',
    ...overrides,
  };
}

describe('RegrasRiscoTab', () => {
  beforeEach(() => {
    mutateCriar.mockReset();
    mutateAtualizar.mockReset();
    mutateExcluir.mockReset();
    estadoRegras = { data: [], isLoading: false, isError: false, error: null };
    auth = { currentEmpresaId: 'emp-1', isAdminGlobal: true };
  });

  it('mostra a regra real com impacto, condição e data em PT-BR', () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRiscoTab />);

    expect(screen.getByText('Atraso recorrente')).toBeInTheDocument();
    expect(screen.getByText('Cliente com mais de 3 atrasos')).toBeInTheDocument();
    expect(screen.getByText(/Impacto -50/)).toBeInTheDocument();
    expect(screen.getByText('{"campo":"atrasos","operador":">","valor":3}')).toBeInTheDocument();
    expect(screen.getByText(/Atualizada em 30\/07\/2026/)).toBeInTheDocument();
  });

  it('persiste o liga/desliga da regra', async () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRiscoTab />);

    await userEvent.click(screen.getByRole('switch', { name: 'Ativar regra Atraso recorrente' }));

    expect(mutateAtualizar).toHaveBeenCalledWith({ id: 'r1', is_active: false });
  });

  it('pede confirmação antes de excluir', async () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRiscoTab />);

    await userEvent.click(screen.getByRole('button', { name: 'Remover regra Atraso recorrente' }));

    expect(mutateExcluir).not.toHaveBeenCalled();
    expect(screen.getByText('Excluir regra de risco?')).toBeInTheDocument();
  });

  it('cria regra validando a condição JSON', async () => {
    render(<RegrasRiscoTab />);

    await userEvent.click(screen.getByRole('button', { name: /Nova Regra/ }));
    await userEvent.type(screen.getByLabelText('Nome'), 'Limite estourado');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar regra' }));

    // condição ainda é "{ }" vazio
    expect(screen.getByRole('alert')).toHaveTextContent(/não pode ser um objeto vazio/);
    expect(mutateCriar).not.toHaveBeenCalled();

    const campo = screen.getByLabelText('Condição (JSON)');
    await userEvent.clear(campo);
    await userEvent.paste('{"campo":"limite","operador":">","valor":1}');
    const impacto = screen.getByLabelText('Impacto no score');
    await userEvent.clear(impacto);
    await userEvent.type(impacto, '-25,5');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar regra' }));

    expect(mutateCriar).toHaveBeenCalledWith(
      {
        name: 'Limite estourado',
        description: null,
        condition: { campo: 'limite', operador: '>', valor: 1 },
        score_impact: -25.5,
        is_active: true,
      },
      expect.any(Object)
    );
  });

  it('recusa JSON inválido sem chamar o banco', async () => {
    render(<RegrasRiscoTab />);

    await userEvent.click(screen.getByRole('button', { name: /Nova Regra/ }));
    await userEvent.type(screen.getByLabelText('Nome'), 'X');
    const campo = screen.getByLabelText('Condição (JSON)');
    await userEvent.clear(campo);
    await userEvent.paste('{quebrado');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar regra' }));

    expect(screen.getByRole('alert')).toHaveTextContent('não é um JSON válido');
    expect(mutateCriar).not.toHaveBeenCalled();
  });

  it('filtra por situação e por texto', async () => {
    estadoRegras = {
      data: [
        regra(),
        regra({ id: 'r2', name: 'Limite estourado', description: null, is_active: false }),
      ],
      isLoading: false,
      isError: false,
      error: null,
    };
    render(<RegrasRiscoTab />);

    await userEvent.type(screen.getByLabelText('Buscar regra de risco'), 'limite');
    expect(screen.queryByText('Atraso recorrente')).not.toBeInTheDocument();
    expect(screen.getByText('Limite estourado')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Buscar regra de risco'));
    await userEvent.type(screen.getByLabelText('Buscar regra de risco'), 'inexistente');
    expect(screen.getByText('Nenhuma regra corresponde aos filtros.')).toBeInTheDocument();
  });

  it('esconde escrita para quem não é admin', () => {
    auth = { currentEmpresaId: 'emp-1', isAdminGlobal: false };
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    render(<RegrasRiscoTab />);

    expect(screen.getByText('Atraso recorrente')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nova Regra/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar regra/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remover regra/ })).not.toBeInTheDocument();
  });

  it('mostra erro de carregamento em vez de lista vazia', () => {
    estadoRegras = {
      data: [],
      isLoading: false,
      isError: true,
      error: new Error('permission denied'),
    };
    render(<RegrasRiscoTab />);

    expect(
      screen.getByText(/Não foi possível carregar as regras de risco: permission denied/)
    ).toBeInTheDocument();
  });

  it('mostra estado de carregamento', () => {
    estadoRegras = { data: [], isLoading: true, isError: false, error: null };
    render(<RegrasRiscoTab />);
    expect(screen.getByText('Carregando regras…')).toBeInTheDocument();
  });

  it('mostra estado vazio quando a empresa não tem regra', () => {
    render(<RegrasRiscoTab />);

    expect(screen.getByText('Nenhuma regra de risco configurada.')).toBeInTheDocument();
    expect(screen.getByText('Clique para criar a primeira regra')).toBeInTheDocument();
  });

  it('pede para selecionar empresa quando não há empresa ativa', () => {
    auth = { currentEmpresaId: null, isAdminGlobal: true };
    render(<RegrasRiscoTab />);

    expect(
      screen.getByText('Selecione uma empresa para ver as regras de risco.')
    ).toBeInTheDocument();
  });
});
