import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom, mockInvokeAsaas, mockHasRole, chain } = vi.hoisted(() => {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  return {
    mockFrom: vi.fn(),
    mockInvokeAsaas: vi.fn(),
    mockHasRole: vi.fn(),
    chain,
  };
});

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAsaas.helpers', () => ({ invokeAsaas: mockInvokeAsaas }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ hasRole: mockHasRole }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { RiscoCreditoCard } from '../RiscoCreditoCard';

function mockRows(rows: unknown[], error: unknown = null) {
  chain.limit = vi.fn().mockResolvedValue({ data: rows, error });
  chain.order = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue(chain);
}

function montar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <RiscoCreditoCard clienteId="c1" />
    </QueryClientProvider>
  );
}

const analise = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  cliente_id: 'c1',
  score_risco: 850,
  faixa_risco: 'BAIXO',
  recomendacao: 'Manter limite atual',
  created_at: '2026-12-01T15:30:00Z',
  ...over,
});

describe('RiscoCreditoCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasRole.mockReturnValue(true);
  });

  it('lê asaas_credit_risk_analysis do cliente, mais recente primeiro', async () => {
    mockRows([analise()]);
    montar();
    expect(await screen.findByText('Manter limite atual')).toBeInTheDocument();
    expect(mockFrom).toHaveBeenCalledWith('asaas_credit_risk_analysis');
    expect(chain.eq).toHaveBeenCalledWith('cliente_id', 'c1');
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(screen.getByText('850')).toBeInTheDocument();
    expect(screen.getByText('Risco baixo')).toBeInTheDocument();
  });

  it('mostra estado vazio quando não há análise', async () => {
    mockRows([]);
    montar();
    expect(await screen.findByText(/Nenhuma análise de risco registrada/)).toBeInTheDocument();
  });

  it('mostra erro quando a leitura falha', async () => {
    mockRows([], { message: 'falhou' });
    montar();
    expect(await screen.findByText(/Não foi possível carregar/)).toBeInTheDocument();
  });

  it('lista análises anteriores com score e faixa', async () => {
    mockRows([
      analise(),
      analise({
        id: 'a0',
        score_risco: 300,
        faixa_risco: 'ALTO',
        created_at: '2026-11-01T12:00:00Z',
      }),
    ]);
    montar();
    expect(await screen.findByText(/300 · Risco alto/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reanalisar' })).toBeInTheDocument();
  });

  it('Analisar chama asaas-proxy analisar_risco_cliente e recarrega', async () => {
    mockRows([]);
    mockInvokeAsaas.mockResolvedValue({ score: 500, faixa: 'MEDIO', recommendation: 'x' });
    montar();
    const botao = await screen.findByRole('button', { name: 'Analisar' });
    await userEvent.click(botao);
    await waitFor(() =>
      expect(mockInvokeAsaas).toHaveBeenCalledWith('analisar_risco_cliente', { cliente_id: 'c1' })
    );
    await waitFor(() => expect(chain.limit).toHaveBeenCalledTimes(2));
  });

  it('sem papel admin/financeiro não mostra o botão Analisar, só a leitura', async () => {
    mockHasRole.mockReturnValue(false);
    mockRows([analise()]);
    montar();
    expect(await screen.findByText('Manter limite atual')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
