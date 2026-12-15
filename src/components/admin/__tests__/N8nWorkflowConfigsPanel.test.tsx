/**
 * Testes — N8nWorkflowConfigsPanel
 *
 * `n8n_workflow_configs` existia em produção com RLS, policy para admin/manager
 * e zero linhas, e a edge function `n8n-dispatch` só envia evento para linha
 * ativa dessa tabela. Sem tela, ninguém podia cadastrar: o roteamento ficava
 * parado. Estes testes cobrem listar vazio, criar, pausar e o erro de RLS.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  eq: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    success: (...a: unknown[]) => mocks.toastSuccess(...a),
    error: (...a: unknown[]) => mocks.toastError(...a),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => mocks.select() }),
      insert: (payload: unknown) => mocks.insert(payload),
      update: (payload: unknown) => ({
        eq: (coluna: string, valor: string) => mocks.update(payload, coluna, valor),
      }),
      delete: () => ({ eq: (coluna: string, valor: string) => mocks.del(coluna, valor) }),
    }),
  },
}));

// Os logs têm teste próprio (N8nDispatchLogsPanel.test.tsx); aqui só o CRUD.
vi.mock('../N8nDispatchLogsPanel', () => ({ N8nDispatchLogsPanel: () => null }));

import { N8nWorkflowConfigsPanel } from '../N8nWorkflowConfigsPanel';

const CONFIG = {
  id: 'cfg-1',
  name: 'Alerta de inadimplência',
  event_type: 'conta_vencida',
  webhook_url: 'https://n8n.exemplo.com/webhook/abc',
  enabled: true,
  min_risk_score: 0,
  max_risk_score: 100,
  retry_count: 3,
  timeout_ms: 15000,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.update.mockResolvedValue({ error: null });
  mocks.del.mockResolvedValue({ error: null });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

describe('N8nWorkflowConfigsPanel', () => {
  it('avisa que o roteamento está parado quando não há automação cadastrada', async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    render(<N8nWorkflowConfigsPanel />, { wrapper });

    expect(await screen.findByText(/roteamento para o n8n está parado/i)).toBeInTheDocument();
  });

  it('cria a automação com os campos do formulário', async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    const user = userEvent.setup();
    render(<N8nWorkflowConfigsPanel />, { wrapper });

    await user.click(await screen.findByRole('button', { name: /Nova automação/i }));
    await user.type(screen.getByLabelText('Nome'), 'Alerta de inadimplência');
    await user.type(screen.getByLabelText(/Tipo de evento/i), 'conta_vencida');
    await user.type(
      screen.getByLabelText(/URL do webhook/i),
      'https://n8n.exemplo.com/webhook/abc'
    );
    await user.click(screen.getByRole('button', { name: 'Criar' }));

    await waitFor(() =>
      expect(mocks.insert).toHaveBeenCalledWith({
        name: 'Alerta de inadimplência',
        event_type: 'conta_vencida',
        webhook_url: 'https://n8n.exemplo.com/webhook/abc',
        enabled: true,
        min_risk_score: 0,
        max_risk_score: 100,
        retry_count: 3,
        timeout_ms: 15000,
      })
    );
  });

  it('pausa a automação pelo switch da linha', async () => {
    mocks.select.mockResolvedValue({ data: [CONFIG], error: null });
    const user = userEvent.setup();
    render(<N8nWorkflowConfigsPanel />, { wrapper });

    await user.click(await screen.findByRole('switch', { name: /Pausar automação/i }));

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
    const [payload, coluna, valor] = mocks.update.mock.calls[0];
    expect((payload as { enabled: boolean }).enabled).toBe(false);
    expect(coluna).toBe('id');
    expect(valor).toBe('cfg-1');
  });

  it('traduz o erro de RLS em vez de mostrar a mensagem do Postgres', async () => {
    mocks.select.mockResolvedValue({
      data: null,
      error: new Error(
        'new row violates row-level security policy for table "n8n_workflow_configs"'
      ),
    });
    render(<N8nWorkflowConfigsPanel />, { wrapper });

    expect(
      await screen.findByText(/Só admin ou manager pode gerenciar as automações n8n/i)
    ).toBeInTheDocument();
  });
});
