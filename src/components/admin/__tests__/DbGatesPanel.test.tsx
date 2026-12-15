/**
 * Painel "Saúde e segurança do banco": executa os 9 gates pela RPC admin,
 * ordena por severidade, tolera gate com erro e compara com a execução anterior.
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  role: 'admin' as string | null,
  rpc: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mocks.role }) }));
vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: { rpc: (...a: unknown[]) => mocks.rpc(...a) },
}));

import { DbGatesPanel } from '../DbGatesPanel';
import { CHAVE_HISTORICO_GATES } from '@/lib/db-gates';

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <DbGatesPanel />
    </QueryClientProvider>
  );
}

const POR_GATE: Record<string, unknown[]> = {
  '29': [{ gate: '29', objeto: 'fn_vaza', detalhe: 'contas_pagar', extra: null, motivo: null }],
  '33': [
    {
      gate: '33',
      objeto: 'contas_receber',
      detalhe: 'idx_a',
      extra: 'idx_b',
      motivo: 'mesmas colunas',
    },
  ],
};

// O setup global troca localStorage por vi.fn(); aqui o histórico precisa de storage real.
function instalarStorageEmMemoria() {
  const dados = new Map<string, string>();
  const storage = {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, String(v)),
    removeItem: (k: string) => void dados.delete(k),
    clear: () => dados.clear(),
  };
  Object.defineProperty(window, 'localStorage', { value: storage, configurable: true });
}

beforeEach(() => {
  mocks.role = 'admin';
  instalarStorageEmMemoria();
  mocks.rpc
    .mockReset()
    .mockImplementation((_fn: string, args: { p_gate: string }) =>
      Promise.resolve({ data: POR_GATE[args.p_gate] ?? [], error: null })
    );
});

describe('DbGatesPanel', () => {
  it('não consulta o banco para quem não é admin', () => {
    mocks.role = 'financeiro';
    montar();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /executar gates/i })).toBeDisabled();
  });

  it('executa os 9 gates e mostra o mais grave primeiro, com recomendação', async () => {
    montar();
    await waitFor(() => expect(screen.getByText('fn_vaza')).toBeInTheDocument());

    const gates = mocks.rpc.mock.calls.map((c) => (c[1] as { p_gate: string }).p_gate).sort();
    expect(gates).toEqual(['25', '27', '29', '30', '31', '32', '33', '34', '35']);
    expect(mocks.rpc.mock.calls.every((c) => c[0] === 'get_db_gate_findings')).toBe(true);

    const itens = screen.getAllByRole('listitem');
    expect(itens[0]).toHaveTextContent('fn_vaza');
    expect(itens[1]).toHaveTextContent('contas_receber');
    expect(screen.getByText('Crítica: 1')).toBeInTheDocument();
    expect(screen.getByText('Baixa: 1')).toBeInTheDocument();
    expect(screen.getAllByText(/Recomendação:/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Gate 29 (1)' })).toBeInTheDocument();
  });

  it('filtra por gate', async () => {
    montar();
    await waitFor(() => expect(screen.getByText('fn_vaza')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Gate 33 (1)' }));
    expect(screen.queryByText('fn_vaza')).not.toBeInTheDocument();
    expect(screen.getByText('contas_receber')).toBeInTheDocument();
  });

  it('um gate com erro não derruba os demais e não vira histórico', async () => {
    mocks.rpc.mockImplementation((_fn: string, args: { p_gate: string }) =>
      args.p_gate === '27'
        ? Promise.resolve({ data: null, error: { message: 'permission denied' } })
        : Promise.resolve({ data: POR_GATE[args.p_gate] ?? [], error: null })
    );
    montar();
    await waitFor(() =>
      expect(screen.getByText(/Gate 27 não executou: permission denied/)).toBeInTheDocument()
    );
    expect(screen.getByText('fn_vaza')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gate 27 (erro)' })).toBeInTheDocument();
    expect(window.localStorage.getItem(CHAVE_HISTORICO_GATES)).toBeNull();
  });

  it('compara com a execução anterior guardada no navegador', async () => {
    window.localStorage.setItem(
      CHAVE_HISTORICO_GATES,
      JSON.stringify({ executadoEm: '2026-12-01T10:00:00.000Z', contagens: { '29': 3 } })
    );
    montar();
    await waitFor(() => expect(screen.getByText('fn_vaza')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Gate 29 (1)' }));
    expect(screen.getByText('-2 desde a última execução')).toBeInTheDocument();
    // a execução atual passa a ser a "anterior" da próxima
    expect(
      JSON.parse(window.localStorage.getItem(CHAVE_HISTORICO_GATES) ?? '{}').contagens['29']
    ).toBe(1);
  });
});
