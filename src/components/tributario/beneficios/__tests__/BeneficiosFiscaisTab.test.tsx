import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// jsdom não implementa captura de ponteiro nem rolagem, exigidas pelos selects do Radix.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

const mutateCriar = vi.fn();
const refetch = vi.fn();
const mutateAtualizar = vi.fn();
const mutateExcluir = vi.fn();
let estado: {
  data: unknown[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch?: () => void;
} = {
  data: [],
  isLoading: false,
  isError: false,
  error: null,
};
let auth: { isAdminGlobal: boolean } = { isAdminGlobal: true };

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useBeneficiosFiscais', () => ({
  useBeneficiosFiscais: () => estado,
  useCriarBeneficioFiscal: () => ({ mutate: mutateCriar, isPending: false }),
  useAtualizarBeneficioFiscal: () => ({ mutate: mutateAtualizar, isPending: false }),
  useExcluirBeneficioFiscal: () => ({ mutate: mutateExcluir, isPending: false }),
}));

// Imports (após os mocks)
import { BeneficiosFiscaisTab } from '../BeneficiosFiscaisTab';

function item(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b1',
    codigo: 'SP-CRED-01',
    nome: 'Crédito presumido SP',
    uf: 'SP',
    tipo: 'CREDITO_PRESUMIDO',
    descricao: null,
    percentual: 0.075,
    criterios: {},
    base_legal: 'RICMS/SP art. 1',
    vigente_de: '2026-01-01',
    vigente_ate: null,
    ...overrides,
  };
}

describe('BeneficiosFiscaisTab', () => {
  beforeEach(() => {
    mutateCriar.mockReset();
    mutateAtualizar.mockReset();
    mutateExcluir.mockReset();
    estado = { data: [], isLoading: false, isError: false, error: null };
    auth = { isAdminGlobal: true };
  });

  it('lista UF, nome/código, tipo, percentual, base legal, vigência e situação', () => {
    estado = { ...estado, data: [item()] };
    render(<BeneficiosFiscaisTab />);
    expect(screen.getByRole('cell', { name: 'SP' })).toBeInTheDocument();
    expect(screen.getByText('Crédito presumido SP')).toBeInTheDocument();
    expect(screen.getByText('SP-CRED-01')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Crédito presumido' })).toBeInTheDocument();
    expect(screen.getByText('7,5%')).toBeInTheDocument();
    expect(screen.getByText('RICMS/SP art. 1')).toBeInTheDocument();
    expect(screen.getByText(/01\/01\/2026/)).toHaveTextContent('em aberto');
    expect(screen.getByText('Ativo')).toBeInTheDocument();
  });

  it('marca como inativo o benefício encerrado e não oferece encerrar de novo', () => {
    estado = { ...estado, data: [item({ vigente_ate: '2026-02-01' })] };
    render(<BeneficiosFiscaisTab />);
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Encerrar vigência de/ })).not.toBeInTheDocument();
  });

  it('mostra carregando, erro e vazio', () => {
    estado = { ...estado, isLoading: true };
    const { rerender } = render(<BeneficiosFiscaisTab />);
    expect(screen.getByLabelText('Carregando benefícios fiscais')).toBeInTheDocument();

    estado = { data: [], isLoading: false, isError: true, error: new Error('boom'), refetch };
    rerender(<BeneficiosFiscaisTab />);
    expect(screen.getByText('Não foi possível carregar os benefícios fiscais')).toBeInTheDocument();
    expect(screen.getByText(/boom/)).toBeInTheDocument();
    screen.getByRole('button', { name: /Tentar novamente/ }).click();
    expect(refetch).toHaveBeenCalledTimes(1);

    estado = { data: [], isLoading: false, isError: false, error: null };
    rerender(<BeneficiosFiscaisTab />);
    expect(screen.getByText('Nenhum benefício fiscal cadastrado.')).toBeInTheDocument();
  });

  it('filtra por busca e por situação, e limpa os filtros quando nada corresponde', async () => {
    const user = userEvent.setup();
    estado = {
      ...estado,
      data: [
        item(),
        item({
          id: 'b2',
          codigo: 'MG-DIF-01',
          nome: 'Diferimento MG',
          uf: 'MG',
          tipo: 'DIFERIMENTO',
        }),
        item({
          id: 'b3',
          codigo: 'RJ-OLD',
          nome: 'Antigo RJ',
          uf: 'RJ',
          vigente_ate: '2026-02-01',
        }),
      ],
    };
    render(<BeneficiosFiscaisTab />);
    expect(screen.getByText('Diferimento MG')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Buscar benefício'), 'diferimento');
    expect(screen.getByText('Diferimento MG')).toBeInTheDocument();
    expect(screen.queryByText('Crédito presumido SP')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Buscar benefício'));
    await user.click(screen.getByLabelText('Filtrar por situação'));
    await user.click(await screen.findByRole('option', { name: 'Somente encerrados' }));
    expect(screen.getByText('Antigo RJ')).toBeInTheDocument();
    expect(screen.queryByText('Diferimento MG')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Buscar benefício'), 'zzz');
    expect(screen.getByText('Nenhum benefício corresponde aos filtros.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByText('Diferimento MG')).toBeInTheDocument();
  });

  it('filtra por UF', async () => {
    const user = userEvent.setup();
    estado = {
      ...estado,
      data: [item(), item({ id: 'b2', codigo: 'MG-1', nome: 'Benefício MG', uf: 'MG' })],
    };
    render(<BeneficiosFiscaisTab />);
    await user.click(screen.getByLabelText('Filtrar por UF'));
    await user.click(await screen.findByRole('option', { name: 'MG' }));
    expect(screen.getByText('Benefício MG')).toBeInTheDocument();
    expect(screen.queryByText('Crédito presumido SP')).not.toBeInTheDocument();
  });

  it('não-admin só lê: sem criar, editar, encerrar nem excluir', () => {
    auth = { isAdminGlobal: false };
    estado = { ...estado, data: [item()] };
    render(<BeneficiosFiscaisTab />);
    expect(screen.getByText('Crédito presumido SP')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Novo benefício/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar benefício/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Encerrar vigência/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir benefício/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Somente administradores podem alterar/)).toBeInTheDocument();
  });

  it('admin cria: bloqueia inválido, mostra erros e envia o payload válido', async () => {
    const user = userEvent.setup();
    render(<BeneficiosFiscaisTab />);
    await user.click(screen.getByRole('button', { name: /Novo benefício/ }));
    const dialogo = await screen.findByRole('dialog');

    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateCriar).not.toHaveBeenCalled();
    expect(within(dialogo).getByText('Selecione o tipo.')).toBeInTheDocument();
    expect(within(dialogo).getByText(/Informe o código/)).toBeInTheDocument();

    await user.type(within(dialogo).getByLabelText('Código'), 'GO-ISEN-01');
    await user.type(within(dialogo).getByLabelText('Nome'), 'Isenção GO');
    await user.click(within(dialogo).getByLabelText('Tipo'));
    await user.click(await screen.findByRole('option', { name: 'Isenção' }));
    await user.click(within(dialogo).getByLabelText('UF'));
    await user.click(await screen.findByRole('option', { name: 'GO' }));
    await user.type(within(dialogo).getByLabelText('Percentual (%)'), '150');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateCriar).not.toHaveBeenCalled();
    expect(within(dialogo).getByText('O percentual deve estar entre 0 e 100.')).toBeInTheDocument();

    await user.clear(within(dialogo).getByLabelText('Percentual (%)'));
    await user.type(within(dialogo).getByLabelText('Percentual (%)'), '12,5');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateCriar).toHaveBeenCalledTimes(1);
    expect(mutateCriar.mock.calls[0][0]).toMatchObject({
      codigo: 'GO-ISEN-01',
      nome: 'Isenção GO',
      uf: 'GO',
      tipo: 'ISENCAO',
      percentual: 0.125,
      criterios: {},
      vigente_ate: null,
    });
  });

  it('admin edita e envia o update com o id', async () => {
    const user = userEvent.setup();
    estado = { ...estado, data: [item()] };
    render(<BeneficiosFiscaisTab />);
    await user.click(screen.getByRole('button', { name: /Editar benefício SP-CRED-01/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByLabelText('Percentual (%)')).toHaveValue('7.5');
    await user.type(within(dialogo).getByLabelText('Descrição'), 'Detalhe');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateAtualizar).toHaveBeenCalledTimes(1);
    expect(mutateAtualizar.mock.calls[0][0]).toMatchObject({
      id: 'b1',
      codigo: 'SP-CRED-01',
      percentual: 0.075,
      descricao: 'Detalhe',
    });
    expect(mutateCriar).not.toHaveBeenCalled();
  });

  it('admin encerra vigência só após confirmar, gravando vigente_ate', async () => {
    const user = userEvent.setup();
    estado = { ...estado, data: [item()] };
    render(<BeneficiosFiscaisTab />);
    await user.click(screen.getByRole('button', { name: /Encerrar vigência de SP-CRED-01/ }));
    expect(mutateAtualizar).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Encerrar vigência' }));
    expect(mutateAtualizar).toHaveBeenCalledTimes(1);
    expect(mutateAtualizar.mock.calls[0][0]).toMatchObject({
      id: 'b1',
      vigente_ate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it('admin exclui só após confirmar', async () => {
    const user = userEvent.setup();
    estado = { ...estado, data: [item()] };
    render(<BeneficiosFiscaisTab />);
    await user.click(screen.getByRole('button', { name: /Excluir benefício SP-CRED-01/ }));
    expect(mutateExcluir).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
    expect(mutateExcluir).toHaveBeenCalledWith('b1');
  });
});
