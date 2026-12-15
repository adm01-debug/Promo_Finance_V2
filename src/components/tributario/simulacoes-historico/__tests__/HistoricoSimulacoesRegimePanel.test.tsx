import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Tables } from '@/integrations/supabase/types';
import {
  executarSimulacaoRegimes,
  lerSimulacao,
  montarLinhaSimulacao,
  normalizarInputs,
  type SimulacaoHistorico,
} from '@/lib/tributario/simulacoes-historico';
import { HistoricoSimulacoesRegimePanel } from '../HistoricoSimulacoesRegimePanel';

const reexecutarMutate = vi.fn();
const excluirMutateAsync = vi.fn().mockResolvedValue(undefined);

let estadoConsulta: {
  isLoading: boolean;
  isError: boolean;
  data?: { itens: SimulacaoHistorico[]; total: number };
};
let empresa: string | null = 'emp-1';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: empresa }),
}));
vi.mock('@/hooks/useHistoricoSimulacoesRegime', () => ({
  useHistoricoSimulacoesRegime: () => ({ ...estadoConsulta, refetch: vi.fn() }),
  useReexecutarSimulacaoRegime: () => ({ mutate: reexecutarMutate, isPending: false }),
  useExcluirSimulacaoRegime: () => ({ mutateAsync: excluirMutateAsync, isPending: false }),
}));

function simulacao(id: string, faturamento: number, criada: string): SimulacaoHistorico {
  const inputs = normalizarInputs(
    { faturamentoAnual: faturamento, margemLucro: 15, percentualServicos: 40, folhaAnual: 200_000 },
    { anoReferencia: 2026, mesReferencia: 6, regimeAtual: null }
  );
  const linha = montarLinhaSimulacao(inputs, executarSimulacaoRegimes(inputs), {
    empresaId: 'emp-1',
    userId: 'u1',
  });
  return lerSimulacao({
    ...linha,
    id,
    created_at: criada,
    updated_at: criada,
  } as unknown as Tables<'simulacoes'>);
}

describe('HistoricoSimulacoesRegimePanel', () => {
  beforeEach(() => {
    reexecutarMutate.mockClear();
    excluirMutateAsync.mockClear();
    empresa = 'emp-1';
    estadoConsulta = { isLoading: false, isError: false, data: { itens: [], total: 0 } };
  });

  it('mostra estado vazio quando não há simulações', () => {
    render(<HistoricoSimulacoesRegimePanel />);
    expect(screen.getByText('Nenhuma simulação registrada')).toBeInTheDocument();
  });

  it('mostra erro com opção de tentar novamente', () => {
    estadoConsulta = { isLoading: false, isError: true };
    render(<HistoricoSimulacoesRegimePanel />);
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('pede empresa quando nenhuma está selecionada', () => {
    empresa = null;
    render(<HistoricoSimulacoesRegimePanel />);
    expect(screen.getByText('Selecione uma empresa')).toBeInTheDocument();
  });

  it('lista, abre, compara duas e reexecuta', () => {
    const a = simulacao('a', 1_000_000, '2026-06-01T10:00:00Z');
    const b = simulacao('b', 2_000_000, '2026-06-02T10:00:00Z');
    estadoConsulta = { isLoading: false, isError: false, data: { itens: [b, a], total: 2 } };
    render(<HistoricoSimulacoesRegimePanel />);

    const comparar = screen.getByRole('button', { name: /Comparar selecionadas \(0\/2\)/ });
    expect(comparar).toBeDisabled();

    fireEvent.click(screen.getAllByRole('button', { name: 'Reexecutar com os mesmos inputs' })[0]);
    expect(reexecutarMutate).toHaveBeenCalledWith(b);

    const caixas = screen.getAllByRole('checkbox');
    fireEvent.click(caixas[0]);
    fireEvent.click(caixas[1]);
    expect(screen.getByRole('button', { name: /Comparar selecionadas \(2\/2\)/ })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /Comparar selecionadas/ }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByText('Comparar simulações')).toBeInTheDocument();
    expect(within(dialogo).getByText('Faturamento anual')).toBeInTheDocument();
  });

  it('abre o detalhe da simulação', () => {
    const a = simulacao('a', 1_000_000, '2026-06-01T10:00:00Z');
    estadoConsulta = { isLoading: false, isError: false, data: { itens: [a], total: 1 } };
    render(<HistoricoSimulacoesRegimePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir simulação' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByText(/Regime recomendado/)).toBeInTheDocument();
    expect(within(dialogo).getByText(/Hash dos inputs/)).toBeInTheDocument();
  });

  it('exclui após confirmação', async () => {
    const a = simulacao('a', 1_000_000, '2026-06-01T10:00:00Z');
    estadoConsulta = { isLoading: false, isError: false, data: { itens: [a], total: 1 } };
    render(<HistoricoSimulacoesRegimePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir simulação' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }));
    await vi.waitFor(() => expect(excluirMutateAsync).toHaveBeenCalledWith('a'));
    await vi.waitFor(() =>
      expect(screen.queryByText('Excluir simulação do histórico?')).not.toBeInTheDocument()
    );
  });
});
