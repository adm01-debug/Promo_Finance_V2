/**
 * `webhook_events` não tinha nenhum leitor em src/. O painel lista os eventos,
 * filtra por tipo/situação, mostra o payload sem segredos e marca como
 * processado ou reabre.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Chamada = { metodo: string; args: unknown[] };
const { mockFrom, chamadas } = vi.hoisted(() => ({ mockFrom: vi.fn(), chamadas: [] as Chamada[] }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom },
}));

const { mockToast } = vi.hoisted(() => ({
  mockToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: mockToast }));

const { mockPapel } = vi.hoisted(() => ({ mockPapel: { role: 'admin' as string | null } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mockPapel.role }) }));

import { WebhookEventsPanel } from '../WebhookEventsPanel';

function builder(resultado: { data: unknown; error: unknown; count?: number }) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'limit', 'eq', 'not', 'update']) {
    b[m] = vi.fn((...args: unknown[]) => {
      chamadas.push({ metodo: m, args });
      return b;
    });
  }
  const linhas = Array.isArray(resultado.data) ? (resultado.data as unknown[]) : null;
  const resposta = { ...resultado, count: resultado.count ?? (linhas ? linhas.length : null) };
  b.then = ((ok?: (v: typeof resposta) => unknown, err?: (r: unknown) => unknown) =>
    Promise.resolve(resposta).then(ok as never, err as never)) as never;
  return b;
}

function Wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const PENDENTE = {
  id: 'e1',
  event_type: 'payment_overdue',
  lalamove_order_id: 'ord_9',
  raw_payload: { payment_id: 'pay_002', access_token: 'segredo-123' },
  processed: false,
  processed_at: null,
  error_message: null,
  received_at: '2026-12-01T12:00:00Z',
};
const PROCESSADO = {
  ...PENDENTE,
  id: 'e2',
  event_type: 'order_created',
  lalamove_order_id: null,
  processed: true,
  processed_at: '2026-12-01T13:00:00Z',
};

describe('WebhookEventsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chamadas.length = 0;
    mockPapel.role = 'admin';
  });

  it('não consulta a tabela para quem não é admin global', () => {
    mockPapel.role = 'financeiro';
    mockFrom.mockImplementation(() => builder({ data: [PENDENTE], error: null }));
    const { container } = render(<WebhookEventsPanel />, { wrapper: Wrapper });
    expect(container).toBeEmptyDOMElement();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('lista os eventos de webhook_events, mais recentes primeiro', async () => {
    mockFrom.mockImplementation(() => builder({ data: [PENDENTE, PROCESSADO], error: null }));
    render(<WebhookEventsPanel />, { wrapper: Wrapper });

    expect(await screen.findByText('payment_overdue')).toBeInTheDocument();
    expect(screen.getByText('order_created')).toBeInTheDocument();
    expect(mockFrom).toHaveBeenCalledWith('webhook_events');
    expect(chamadas.find((c) => c.metodo === 'order')?.args[0]).toBe('received_at');
    expect(screen.getByText(/pedido externo ord_9/)).toBeInTheDocument();
  });

  it('mostra o payload formatado com o segredo mascarado', async () => {
    mockFrom.mockImplementation(() => builder({ data: [PENDENTE], error: null }));
    render(<WebhookEventsPanel />, { wrapper: Wrapper });

    await userEvent.click(await screen.findByRole('button', { name: /Ver payload de/i }));
    expect(await screen.findByText(/pay_002/)).toBeInTheDocument();
    expect(screen.queryByText(/segredo-123/)).not.toBeInTheDocument();
  });

  it('marca como processado gravando processed e a data, e limpa o erro', async () => {
    mockFrom.mockImplementation(() => builder({ data: [PENDENTE], error: null }));
    render(<WebhookEventsPanel />, { wrapper: Wrapper });

    await userEvent.click(await screen.findByRole('button', { name: /como processado/i }));

    await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
    const upd = chamadas.find((c) => c.metodo === 'update');
    expect(upd?.args[0]).toMatchObject({ processed: true, error_message: null });
    expect(typeof (upd?.args[0] as { processed_at: string }).processed_at).toBe('string');
    expect(
      chamadas.some((c) => c.metodo === 'eq' && c.args[0] === 'id' && c.args[1] === 'e1')
    ).toBe(true);
  });

  it('reabre um evento processado', async () => {
    mockFrom.mockImplementation(() => builder({ data: [PROCESSADO], error: null }));
    render(<WebhookEventsPanel />, { wrapper: Wrapper });

    await userEvent.click(await screen.findByRole('button', { name: /Reabrir evento/i }));
    await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
    expect(chamadas.find((c) => c.metodo === 'update')?.args[0]).toEqual({
      processed: false,
      processed_at: null,
      error_message: null,
    });
  });

  it('avisa quando a RLS nega o update (0 linhas afetadas)', async () => {
    let n = 0;
    mockFrom.mockImplementation(() =>
      // 1ª chamada é a listagem; a 2ª é o update, que volta vazio.
      builder(n++ === 0 ? { data: [PENDENTE], error: null } : { data: [], error: null })
    );
    render(<WebhookEventsPanel />, { wrapper: Wrapper });

    await userEvent.click(await screen.findByRole('button', { name: /como processado/i }));
    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith('Sem permissão para alterar este evento.')
    );
  });

  it('mostra o motivo quando a leitura falha', async () => {
    mockFrom.mockImplementation(() =>
      builder({ data: null, error: { message: 'permission denied for table webhook_events' } })
    );
    render(<WebhookEventsPanel />, { wrapper: Wrapper });
    expect(
      await screen.findByText(/permission denied for table webhook_events/)
    ).toBeInTheDocument();
  });

  it('estado vazio', async () => {
    mockFrom.mockImplementation(() => builder({ data: [], error: null }));
    render(<WebhookEventsPanel />, { wrapper: Wrapper });
    expect(await screen.findByText(/Nenhum evento neste filtro/i)).toBeInTheDocument();
  });
});
