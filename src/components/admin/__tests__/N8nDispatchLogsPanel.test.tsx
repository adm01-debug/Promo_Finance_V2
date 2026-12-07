/**
 * Testes — N8nDispatchLogsPanel / useN8nDispatchLogs
 *
 * `n8n_dispatch_logs` tinha RLS para admin/manager e nenhuma tela: ninguém via
 * se o webhook chegou ao n8n. Cobre listagem, vazio, filtro de falhas, filtro
 * por automação (hook) e a tradução do erro de RLS.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  tabela: vi.fn(),
  select: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  eq: vi.fn(),
  resultado: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  // Builder encadeável e "thenable", como o do PostgREST.
  const builder: Record<string, unknown> = {
    select: (cols: string) => (mocks.select(cols), builder),
    order: (col: string, opts: unknown) => (mocks.order(col, opts), builder),
    limit: (n: number) => (mocks.limit(n), builder),
    eq: (col: string, val: unknown) => (mocks.eq(col, val), builder),
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(mocks.resultado()).then(resolve, reject),
  };
  return {
    supabase: {
      from: (t: string) => {
        mocks.tabela(t);
        return builder;
      },
    },
  };
});

import { N8nDispatchLogsPanel } from '../N8nDispatchLogsPanel';
import { useN8nDispatchLogs } from '@/hooks/useN8nDispatchLogs';

const CONFIGS = [{ id: 'cfg-1', name: 'Alerta de inadimplência' }];

const LOG_OK = {
  id: 'log-1',
  config_id: 'cfg-1',
  event_type: 'conta_vencida',
  risk_score: 72,
  success: true,
  response_status: 200,
  attempt: 1,
  duration_ms: 1234,
  error: null,
  created_at: '2026-12-01T13:30:00Z',
};

const LOG_FALHA = {
  ...LOG_OK,
  id: 'log-2',
  success: false,
  response_status: 500,
  attempt: 3,
  duration_ms: 15000,
  error: 'HTTP 500 do n8n',
};

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('N8nDispatchLogsPanel', () => {
  it('lista os disparos com status, tentativa, duração e erro', async () => {
    mocks.resultado.mockResolvedValue({ data: [LOG_OK, LOG_FALHA], error: null });
    render(<N8nDispatchLogsPanel configs={CONFIGS} />, { wrapper });

    expect(await screen.findByText('Enviado')).toBeInTheDocument();
    expect(screen.getByText('Falhou')).toBeInTheDocument();
    expect(screen.getAllByText('Alerta de inadimplência').length).toBeGreaterThan(0);
    expect(screen.getByText('HTTP 500 do n8n')).toBeInTheDocument();
    expect(screen.getByText(/1\.234 ms/)).toBeInTheDocument();
    expect(mocks.tabela).toHaveBeenCalledWith('n8n_dispatch_logs');
    expect(mocks.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(mocks.limit).toHaveBeenCalledWith(100);
  });

  it('mostra estado vazio quando não há disparo', async () => {
    mocks.resultado.mockResolvedValue({ data: [], error: null });
    render(<N8nDispatchLogsPanel configs={CONFIGS} />, { wrapper });

    expect(await screen.findByText(/Nenhum disparo registrado ainda/i)).toBeInTheDocument();
  });

  it('filtra só falhas ao ligar o switch', async () => {
    mocks.resultado.mockResolvedValue({ data: [LOG_FALHA], error: null });
    const user = userEvent.setup();
    render(<N8nDispatchLogsPanel configs={CONFIGS} />, { wrapper });

    await screen.findByText('Falhou');
    expect(mocks.eq).not.toHaveBeenCalled();

    await user.click(screen.getByRole('switch', { name: /Só falhas/i }));

    await waitFor(() => expect(mocks.eq).toHaveBeenCalledWith('success', false));
  });

  it('traduz o erro de RLS em vez de mostrar a mensagem do Postgres', async () => {
    mocks.resultado.mockResolvedValue({
      data: null,
      error: new Error('permission denied for table n8n_dispatch_logs'),
    });
    render(<N8nDispatchLogsPanel configs={CONFIGS} />, { wrapper });

    expect(
      await screen.findByText(/Só admin ou manager pode ver os logs de disparo do n8n/i)
    ).toBeInTheDocument();
  });
});

describe('useN8nDispatchLogs', () => {
  it('filtra por config_id quando informado', async () => {
    mocks.resultado.mockResolvedValue({ data: [LOG_OK], error: null });
    const { result } = renderHook(() => useN8nDispatchLogs({ configId: 'cfg-1' }), { wrapper });

    await waitFor(() => expect(result.current.logs).toHaveLength(1));
    expect(mocks.eq).toHaveBeenCalledWith('config_id', 'cfg-1');
  });
});
