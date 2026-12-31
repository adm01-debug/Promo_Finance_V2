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
vi.mock('@/hooks/useBenchmarksSetoriais', () => ({
  useBenchmarksSetoriais: () => estado,
  useCriarBenchmarkSetorial: () => ({ mutate: mutateCriar, isPending: false }),
  useAtualizarBenchmarkSetorial: () => ({ mutate: mutateAtualizar, isPending: false }),
  useExcluirBenchmarkSetorial: () => ({ mutate: mutateExcluir, isPending: false }),
}));

// Imports (após os mocks)
import { BenchmarksSetoriaisTab } from '../BenchmarksSetoriaisTab';

function item(overrides: Record<string, unknown> = {}) {
  return {
    id: 'b1',
    setor: 'Comércio Varejista',
    cnae_prefix: '47',
    regime: 'lucro_presumido',
    carga_media_pct: 11.3,
    carga_p25_pct: null,
    mediana: null,
    carga_p75_pct: null,
    vigencia_inicio: '2026-01-01',
    vigencia_fim: null,
    fonte: 'IBPT 2024',
    ...overrides,
  };
}

describe('BenchmarksSetoriaisTab', () => {
  beforeEach(() => {
    mutateCriar.mockReset();
    mutateAtualizar.mockReset();
    mutateExcluir.mockReset();
    estado = { data: [], isLoading: false, isError: false, error: null };
    auth = { isAdminGlobal: true };
  });

  it('lista cnae/setor, regime, média, ausentes como travessão, vigência, fonte e situação', () => {
    estado = { ...estado, data: [item()] };
    render(<BenchmarksSetoriaisTab />);
    expect(screen.getByText('Comércio Varejista')).toBeInTheDocument();
    expect(screen.getByText('CNAE 47')).toBeInTheDocument();
    expect(screen.getByText('Lucro Presumido')).toBeInTheDocument();
    expect(screen.getByText('11,3%')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText(/01\/01\/2026/)).toHaveTextContent('em aberto');
    expect(screen.getByText('IBPT 2024')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
  });

  it('marca como inativo o benchmark com vigência encerrada e não oferece encerrar de novo', () => {
    estado = { ...estado, data: [item({ vigencia_fim: '2026-02-01' })] };
    render(<BenchmarksSetoriaisTab />);
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Encerrar vigência de/ })).not.toBeInTheDocument();
  });

  it('mostra carregando, erro e vazio', () => {
    estado = { ...estado, isLoading: true };
    const { rerender } = render(<BenchmarksSetoriaisTab />);
    expect(screen.getByLabelText('Carregando benchmarks')).toBeInTheDocument();

    estado = { data: [], isLoading: false, isError: true, error: new Error('boom'), refetch };
    rerender(<BenchmarksSetoriaisTab />);
    expect(
      screen.getByText('Não foi possível carregar os benchmarks setoriais')
    ).toBeInTheDocument();
    expect(screen.getByText(/boom/)).toBeInTheDocument();
    screen.getByRole('button', { name: /Tentar novamente/ }).click();
    expect(refetch).toHaveBeenCalledTimes(1);

    estado = { data: [], isLoading: false, isError: false, error: null };
    rerender(<BenchmarksSetoriaisTab />);
    expect(screen.getByText('Nenhum benchmark setorial cadastrado.')).toBeInTheDocument();
  });

  it('não-admin só lê: sem criar, editar, encerrar nem excluir', () => {
    auth = { isAdminGlobal: false };
    estado = { ...estado, data: [item()] };
    render(<BenchmarksSetoriaisTab />);
    expect(screen.getByText('Comércio Varejista')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Novo benchmark/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar benchmark/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Encerrar vigência/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir benchmark/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Somente administradores podem alterar/)).toBeInTheDocument();
  });

  it('admin cria: bloqueia inválido, mostra erros e envia o payload válido', async () => {
    const user = userEvent.setup();
    render(<BenchmarksSetoriaisTab />);
    await user.click(screen.getByRole('button', { name: /Novo benchmark/ }));
    const dialogo = await screen.findByRole('dialog');

    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateCriar).not.toHaveBeenCalled();
    expect(within(dialogo).getByText('Selecione o regime.')).toBeInTheDocument();
    expect(within(dialogo).getByText('Informe a carga média (%).')).toBeInTheDocument();

    await user.type(within(dialogo).getByLabelText('Setor'), 'Tecnologia');
    await user.type(within(dialogo).getByLabelText(/CNAE/), '62');
    await user.click(within(dialogo).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Simples Nacional' }));
    await user.type(within(dialogo).getByLabelText('Carga média (%)'), '8,7');
    await user.type(within(dialogo).getByLabelText('P25 (%)'), '9');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateCriar).not.toHaveBeenCalled();
    expect(
      within(dialogo).getByText('A média deve ser maior ou igual ao P25.')
    ).toBeInTheDocument();

    await user.clear(within(dialogo).getByLabelText('P25 (%)'));
    await user.type(within(dialogo).getByLabelText('P25 (%)'), '6');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateCriar).toHaveBeenCalledTimes(1);
    expect(mutateCriar.mock.calls[0][0]).toMatchObject({
      setor: 'Tecnologia',
      cnae_prefix: '62',
      regime: 'simples_nacional',
      carga_media_pct: 8.7,
      carga_p25_pct: 6,
      carga_p75_pct: null,
      vigencia_fim: null,
    });
  });

  it('admin edita preenchendo p25/p75 e envia o update com o id', async () => {
    const user = userEvent.setup();
    estado = { ...estado, data: [item()] };
    render(<BenchmarksSetoriaisTab />);
    await user.click(screen.getByRole('button', { name: /Editar benchmark Comércio Varejista/ }));
    const dialogo = await screen.findByRole('dialog');
    await user.type(within(dialogo).getByLabelText('P25 (%)'), '9');
    await user.type(within(dialogo).getByLabelText('P75 (%)'), '14');
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar' }));
    expect(mutateAtualizar).toHaveBeenCalledTimes(1);
    expect(mutateAtualizar.mock.calls[0][0]).toMatchObject({
      id: 'b1',
      carga_media_pct: 11.3,
      carga_p25_pct: 9,
      carga_p75_pct: 14,
      vigencia_fim: null,
    });
  });

  it('admin encerra vigência só após confirmar, gravando vigencia_fim', async () => {
    const user = userEvent.setup();
    estado = { ...estado, data: [item()] };
    render(<BenchmarksSetoriaisTab />);
    await user.click(screen.getByRole('button', { name: /Encerrar vigência de/ }));
    expect(mutateAtualizar).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Encerrar vigência' }));
    expect(mutateAtualizar).toHaveBeenCalledTimes(1);
    expect(mutateAtualizar.mock.calls[0][0]).toMatchObject({
      id: 'b1',
      vigencia_fim: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it('admin exclui só após confirmar', async () => {
    const user = userEvent.setup();
    estado = { ...estado, data: [item()] };
    render(<BenchmarksSetoriaisTab />);
    await user.click(screen.getByRole('button', { name: /Excluir benchmark Comércio Varejista/ }));
    expect(mutateExcluir).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
    expect(mutateExcluir).toHaveBeenCalledWith('b1');
  });
});
