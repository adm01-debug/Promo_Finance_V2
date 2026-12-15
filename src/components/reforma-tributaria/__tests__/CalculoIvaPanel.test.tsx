/**
 * Testes — CalculoIvaPanel
 *
 * A edge function `calculo-iva` estava publicada sem nenhum consumidor: o
 * cronograma de CBS/IBS da LC 214/2025 rodava no backend e ninguém no sistema
 * conseguia chegar nele. Estes testes cobrem o caminho que o usuário faz na
 * tela: estado vazio, cálculo com os números da função e erro da função.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockInvokeEdge } = vi.hoisted(() => ({ mockInvokeEdge: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/edge-function-error', () => ({
  invokeEdge: mockInvokeEdge,
  handleEdgeError: vi.fn(),
  EdgeFunctionError: class EdgeFunctionError extends Error {},
}));

import { CalculoIvaPanel } from '../CalculoIvaPanel';

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
});

const RESPOSTA = {
  ano: 2026,
  cbs: 9000,
  ibs: 1000,
  totalIVA: 10000,
  cargaEfetiva: 1,
  config: { aliq_cbs: 0.9, aliq_ibs: 0.1, redutor_setorial: 0 },
};

describe('CalculoIvaPanel', () => {
  it('começa no estado vazio, com o botão desabilitado até haver faturamento', () => {
    render(<CalculoIvaPanel />, { wrapper });

    expect(screen.getByText(/Informe o faturamento anual/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Calcular IVA/i })).toBeDisabled();
    expect(mockInvokeEdge).not.toHaveBeenCalled();
  });

  it('envia faturamento, ano e setor para a edge function e mostra CBS, IBS e total', async () => {
    mockInvokeEdge.mockResolvedValue(RESPOSTA);
    const user = userEvent.setup();
    render(<CalculoIvaPanel />, { wrapper });

    await user.type(screen.getByLabelText(/Faturamento anual/i), '1000000');
    await user.click(screen.getByRole('button', { name: /Calcular IVA/i }));

    await waitFor(() =>
      expect(mockInvokeEdge).toHaveBeenCalledWith('calculo-iva', {
        faturamentoAnual: 1000000,
        ano: 2026,
        setor: 'geral',
      })
    );

    expect(await screen.findByText('CBS (federal)')).toBeInTheDocument();
    expect(screen.getByText(/Carga efetiva 1\.00%/)).toBeInTheDocument();
    expect(screen.queryByText(/Informe o faturamento anual/i)).not.toBeInTheDocument();
  });

  it('mostra o erro da edge function sem apagar o formulário', async () => {
    mockInvokeEdge.mockRejectedValue(new Error('setor invalido'));
    const user = userEvent.setup();
    render(<CalculoIvaPanel />, { wrapper });

    await user.type(screen.getByLabelText(/Faturamento anual/i), '500000');
    await user.click(screen.getByRole('button', { name: /Calcular IVA/i }));

    expect(await screen.findByText(/Não foi possível calcular/i)).toBeInTheDocument();
    expect(screen.getByText('setor invalido')).toBeInTheDocument();
    expect(screen.getByLabelText(/Faturamento anual/i)).toHaveValue(500000);
  });
});
