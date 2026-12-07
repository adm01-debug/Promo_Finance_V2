/**
 * `ci_security_gate_events` recebe as divergências do gate de privilégios de
 * RPC do CI, mas nenhuma tela lia a tabela. Cobre agrupamento por execução,
 * marcação de inconclusivo (5xx), vazio (gate limpo) e erro de RLS.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GateSegurancaCiPanel } from '../GateSegurancaCiPanel';

const mocks = vi.hoisted(() => ({
  resposta: { data: [] as unknown[], error: null as { message: string } | null },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ limit: () => Promise.resolve(mocks.resposta) }) }),
    }),
  },
}));

const evento = (id: string, fn: string, role: string, status: number, run: string) => ({
  id,
  function_name: fn,
  role_tested: role,
  expected_state: 'deny',
  observed_status: status,
  observed_code: null,
  severity: role === 'anon' ? 'critical' : 'error',
  git_sha: 'e04a0291822fe2849cf2dfef03253b3d62ed5b50',
  workflow_run_url: run,
  exception_notes: null,
  created_at: '2026-11-16T12:44:45Z',
});

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GateSegurancaCiPanel />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  mocks.resposta = { data: [], error: null };
});

describe('GateSegurancaCiPanel', () => {
  it('agrupa por execução e marca 5xx como inconclusivo', async () => {
    mocks.resposta = {
      data: [
        evento('1', 'nfe_unlink_conta_pagar', 'anon', 503, 'https://x/runs/1'),
        evento('2', 'confirmar_conciliacao', 'authenticated', 503, 'https://x/runs/1'),
        evento('3', 'fn_vazou', 'anon', 200, 'https://x/runs/2'),
      ],
      error: null,
    };
    renderizar();
    expect(await screen.findByText('nfe_unlink_conta_pagar')).toBeTruthy();
    expect(screen.getByText('2 divergência(s)')).toBeTruthy();
    expect(screen.getByText('1 divergência(s)')).toBeTruthy();
    expect(screen.getAllByText('inconclusivo')).toHaveLength(2);
    expect(screen.getAllByText('execução no GitHub')).toHaveLength(2);
  });

  it('diz que o gate está limpo quando não há divergência', async () => {
    renderizar();
    expect(await screen.findByText(/gate de privilégios está limpo/)).toBeTruthy();
  });

  it('mostra o erro de acesso', async () => {
    mocks.resposta = { data: [], error: { message: 'permission denied' } };
    renderizar();
    await waitFor(() => expect(screen.getByText(/permission denied/)).toBeTruthy());
  });
});
