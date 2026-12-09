import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const mutateCriar = vi.fn();
const mutateAtualizar = vi.fn();
const mutateExcluir = vi.fn();
let estadoRegras: { data: unknown[]; isLoading: boolean; isError: boolean; error: unknown } = {
  data: [],
  isLoading: false,
  isError: false,
  error: null,
};
let configuracao: unknown = null;
let auth: { currentEmpresaId: string | null; isFinanceiro: boolean } = {
  currentEmpresaId: 'emp-1',
  isFinanceiro: true,
};

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

vi.mock('@/hooks/financial/useRegrasDuplicidade', () => ({
  useRegrasDuplicidade: () => estadoRegras,
  useConfiguracaoDuplicidadeAtiva: () => ({ data: configuracao }),
  useCriarRegraDuplicidade: () => ({ mutate: mutateCriar, isPending: false }),
  useAtualizarRegraDuplicidade: () => ({ mutate: mutateAtualizar, isPending: false }),
  useExcluirRegraDuplicidade: () => ({ mutate: mutateExcluir, isPending: false }),
}));

import { RegrasBloqueioDuplicidadePanel } from '../RegrasBloqueioDuplicidadePanel';

function regra(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    empresa_id: 'emp-1',
    campos_validacao: ['valor', 'fornecedor_id'],
    tempo_bloqueio_minutos: 60,
    ativa: true,
    created_at: '2026-07-28T19:09:01.817Z',
    ...overrides,
  };
}

function renderizar() {
  return render(
    <MemoryRouter>
      <RegrasBloqueioDuplicidadePanel />
    </MemoryRouter>
  );
}

describe('RegrasBloqueioDuplicidadePanel', () => {
  beforeEach(() => {
    mutateCriar.mockReset();
    mutateAtualizar.mockReset();
    mutateExcluir.mockReset();
    estadoRegras = { data: [], isLoading: false, isError: false, error: null };
    configuracao = null;
    auth = { currentEmpresaId: 'emp-1', isFinanceiro: true };
  });

  it('mostra as regras gravadas com campos, tempo e situação', () => {
    estadoRegras = {
      data: [
        regra(),
        regra({
          id: 'r2',
          campos_validacao: ['cnpj_cpf', 'valor'],
          tempo_bloqueio_minutos: 30,
          ativa: false,
        }),
      ],
      isLoading: false,
      isError: false,
      error: null,
    };
    renderizar();

    expect(screen.getByText('Fornecedor + Valor')).toBeInTheDocument();
    expect(screen.getByText('CNPJ/CPF do fornecedor + Valor')).toBeInTheDocument();
    expect(screen.getByText('Bloqueio de 1 h')).toBeInTheDocument();
    expect(screen.getByText('Bloqueio de 30 min')).toBeInTheDocument();
    expect(screen.getByText('Ativa')).toBeInTheDocument();
    expect(screen.getByText('Inativa')).toBeInTheDocument();
    expect(screen.getByText(/aplica as 1 regra\(s\) ativa\(s\)/)).toBeInTheDocument();
  });

  it('marca regra repetida (as 4 linhas de produção são 2 regras duplicadas)', () => {
    estadoRegras = {
      data: [regra(), regra({ id: 'r1b', created_at: '2026-07-28T19:16:39.953Z' })],
      isLoading: false,
      isError: false,
      error: null,
    };
    renderizar();
    expect(screen.getAllByText('Repetida')).toHaveLength(1);
  });

  it('sem regra ativa avisa que vale a configuração antiga', () => {
    estadoRegras = {
      data: [regra({ ativa: false })],
      isLoading: false,
      isError: false,
      error: null,
    };
    configuracao = { versao: 2, campos_validacao: ['valor'], tolerancia_dias: 30 };
    renderizar();
    expect(screen.getByText(/usa a configuração antiga \(versão 2: Valor\)/)).toBeInTheDocument();
  });

  it('configuração antiga com tolerância 0 não vale: aparece o padrão do banco', () => {
    estadoRegras = { data: [], isLoading: false, isError: false, error: null };
    configuracao = { versao: 2, campos_validacao: ['valor'], tolerancia_dias: 0 };
    renderizar();
    expect(screen.queryByText(/usa a configuração antiga/)).not.toBeInTheDocument();
  });

  it('sinaliza regra com campo desconhecido', () => {
    estadoRegras = {
      data: [regra({ campos_validacao: ['valor', 'xpto'] })],
      isLoading: false,
      isError: false,
      error: null,
    };
    renderizar();
    expect(screen.getByText(/Regra ignorada pelo banco/)).toBeInTheDocument();
  });

  it('persiste o liga/desliga', async () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    renderizar();
    await userEvent.click(screen.getByRole('switch', { name: /Ativar regra Fornecedor \+ Valor/ }));
    expect(mutateAtualizar).toHaveBeenCalledWith({ id: 'r1', ativa: false });
  });

  it('cria regra pelo formulário, validando os campos', async () => {
    renderizar();
    await userEvent.click(screen.getByRole('button', { name: /Nova regra/ }));
    await userEvent.click(screen.getByRole('button', { name: /Salvar regra/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Marque ao menos um campo');
    expect(mutateCriar).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Valor'));
    await userEvent.click(screen.getByLabelText('Fornecedor'));
    await userEvent.click(screen.getByRole('button', { name: /Salvar regra/ }));
    expect(mutateCriar).toHaveBeenCalledWith(
      { campos_validacao: ['fornecedor_id', 'valor'], tempo_bloqueio_minutos: 60, ativa: true },
      expect.any(Object)
    );
  });

  it('exclui só depois de confirmar', async () => {
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    renderizar();
    await userEvent.click(screen.getByRole('button', { name: /Remover regra/ }));
    expect(mutateExcluir).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Confirmar|Excluir/ }));
    expect(mutateExcluir).toHaveBeenCalledWith('r1');
  });

  it('quem não é financeiro só lê', () => {
    auth = { currentEmpresaId: 'emp-1', isFinanceiro: false };
    estadoRegras = { data: [regra()], isLoading: false, isError: false, error: null };
    renderizar();
    expect(screen.queryByRole('button', { name: /Nova regra/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('estados de carregando, erro, sem empresa e vazio', () => {
    estadoRegras = { data: [], isLoading: true, isError: false, error: null };
    const { unmount } = renderizar();
    expect(screen.getByText('Carregando regras…')).toBeInTheDocument();
    unmount();

    estadoRegras = { data: [], isLoading: false, isError: true, error: new Error('boom') };
    const r2 = renderizar();
    expect(
      screen.getByText(/Não foi possível carregar as regras de duplicidade: boom/)
    ).toBeInTheDocument();
    r2.unmount();

    auth = { currentEmpresaId: null, isFinanceiro: true };
    const r3 = renderizar();
    expect(screen.getByText(/Selecione uma empresa/)).toBeInTheDocument();
    r3.unmount();

    auth = { currentEmpresaId: 'emp-1', isFinanceiro: true };
    estadoRegras = { data: [], isLoading: false, isError: false, error: null };
    renderizar();
    expect(screen.getByText('Nenhuma regra de duplicidade configurada.')).toBeInTheDocument();
  });
});
