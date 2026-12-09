/**
 * A edge function `webhook-replay` existia em produção (admin-only, replay por
 * ID ou em lote por origem/status) e NENHUM arquivo de src/ a invocava: webhook
 * de cobrança em `failed`/`retrying` só saía da fila pelo cron, e não havia como
 * forçar a reentrega depois de corrigir a causa.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Filtro = { metodo: string; coluna?: unknown; valor?: unknown };
const { mockFrom, filtros } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  filtros: [] as Filtro[],
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: vi.fn() },
}));

const { mockInvokeEdge } = vi.hoisted(() => ({ mockInvokeEdge: vi.fn() }));
vi.mock('@/lib/edge-function-error', () => ({ invokeEdge: mockInvokeEdge }));

const { mockToast } = vi.hoisted(() => ({
  mockToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: mockToast }));

const { mockPapel } = vi.hoisted(() => ({
  mockPapel: { global: 'admin' as string | null, empresa: 'admin' as string | null },
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    role: mockPapel.global,
    roleAtual: mockPapel.empresa,
    // `isAdmin` do provider prioriza o papel da EMPRESA; o painel precisa do
    // papel GLOBAL, que é o que `webhook-replay` e a RLS verificam.
    isAdmin: (mockPapel.empresa ?? mockPapel.global) === 'admin',
  }),
}));

// O visualizador de `webhook_events` tem teste próprio; aqui só importa que a aba o monta.
vi.mock('../WebhookEventsPanel', () => ({
  WebhookEventsPanel: () => <div>visualizador-webhook-events</div>,
}));

import { WebhookReplayPanel } from '../WebhookReplayPanel';

function builder(resultado: { data: unknown; error: unknown; count?: number }) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'in', 'order', 'limit', 'eq']) {
    b[m] = vi.fn((coluna?: unknown, valor?: unknown) => {
      filtros.push({ metodo: m, coluna, valor });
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

const FALHA = {
  id: 'w1',
  source: 'asaas',
  event_type: 'PAYMENT_RECEIVED',
  status: 'failed',
  attempts: 3,
  max_attempts: 5,
  error_message: 'Timeout ao baixar a cobrança',
  external_id: 'evt_123',
  last_error_at: '2026-12-01T12:00:00Z',
  next_retry_at: null,
  created_at: '2026-12-01T10:00:00Z',
};

async function confirma() {
  const botao = await screen.findByRole('button', { name: 'Reprocessar' });
  await userEvent.click(botao);
}

describe('WebhookReplayPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    filtros.length = 0;
    mockPapel.global = 'admin';
    mockPapel.empresa = 'admin';
    mockInvokeEdge.mockResolvedValue({ replayed: 1, results: [{ id: 'w1', ok: true }] });
  });

  it('lê webhooks_log só nos status que a função aceita reenfileirar', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    expect(await screen.findByText('PAYMENT_RECEIVED')).toBeInTheDocument();
    expect(mockFrom).toHaveBeenCalledWith('webhooks_log');
    const filtroStatus = filtros.find((f) => f.metodo === 'in' && f.coluna === 'status');
    expect(filtroStatus?.valor).toEqual(['failed', 'dead', 'retrying']);
    // Sem `nullsFirst: false`, evento que nunca errou subiria ao topo.
    const ordem = filtros.find((f) => f.metodo === 'order' && f.coluna === 'last_error_at');
    expect(ordem?.valor).toMatchObject({ ascending: false, nullsFirst: false });
  });

  it('monta o visualizador de eventos recebidos na mesma aba', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });
    expect(await screen.findByText('visualizador-webhook-events')).toBeInTheDocument();
  });

  it('mostra o motivo da restrição a quem não é admin global, em vez de fila vazia', async () => {
    mockPapel.global = 'financeiro';
    mockPapel.empresa = 'admin'; // isAdmin daria true; o painel não deve usar isso
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    expect(await screen.findByText(/restrito a\s+administradores globais/i)).toBeInTheDocument();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('reprocessa a seleção enviando os ids para webhook-replay', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    await userEvent.click(
      await screen.findByRole('checkbox', { name: /Selecionar webhook PAYMENT_RECEIVED/i })
    );
    await userEvent.click(screen.getByRole('button', { name: /Reprocessar selecionados/i }));
    await confirma();

    await waitFor(() =>
      expect(mockInvokeEdge).toHaveBeenCalledWith('webhook-replay', { ids: ['w1'] })
    );
    expect(mockToast.success).toHaveBeenCalledWith(
      expect.stringContaining('1 webhook(s) reenfileirado')
    );
  });

  it('reprocessa em lote deixando a função resolver os ids pelo filtro', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null, count: 7 }));
    mockInvokeEdge.mockResolvedValue({ replayed: 7, results: [] });
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    await userEvent.click(
      await screen.findByRole('button', { name: /Reprocessar o filtro atual/i })
    );
    await confirma();

    await waitFor(() =>
      expect(mockInvokeEdge).toHaveBeenCalledWith('webhook-replay', { limit: 7 })
    );
  });

  it('não dispara nada sem confirmação', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    await userEvent.click(
      await screen.findByRole('button', { name: /Reprocessar o filtro atual/i })
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));

    expect(mockInvokeEdge).not.toHaveBeenCalled();
  });

  it('mostra o motivo real quando a função recusa', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    mockInvokeEdge.mockRejectedValue(new Error('Somente administradores'));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    await userEvent.click(
      await screen.findByRole('button', { name: /Reprocessar o filtro atual/i })
    );
    await confirma();

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Somente administradores'));
  });

  it('avisa quando o lote não encontra nada elegível', async () => {
    mockFrom.mockImplementation(() => builder({ data: [FALHA], error: null }));
    mockInvokeEdge.mockResolvedValue({ replayed: 0, ids: [] });
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    await userEvent.click(
      await screen.findByRole('button', { name: /Reprocessar o filtro atual/i })
    );
    await confirma();

    await waitFor(() =>
      expect(mockToast.info).toHaveBeenCalledWith(
        'Nenhum webhook elegível encontrado para este filtro.'
      )
    );
  });

  it('expõe o erro de leitura da fila em vez de mostrar fila vazia', async () => {
    mockFrom.mockImplementation(() =>
      builder({ data: null, error: { message: 'permission denied for table webhooks_log' } })
    );
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    expect(await screen.findByText(/permission denied for table webhooks_log/)).toBeInTheDocument();
  });

  it('mostra estado vazio quando não há falha na fila', async () => {
    mockFrom.mockImplementation(() => builder({ data: [], error: null, count: 0 }));
    render(<WebhookReplayPanel />, { wrapper: Wrapper });

    expect(await screen.findByText('Nenhum webhook em falha')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reprocessar o filtro atual/i })).toBeDisabled();
  });
});
