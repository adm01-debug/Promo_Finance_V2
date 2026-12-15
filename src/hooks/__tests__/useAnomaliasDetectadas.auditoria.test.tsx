/**
 * Etapas 060 e 061: falha do log de auditoria de anomalias precisa ficar
 * visível no logger sem bloquear a decisão, e reabertura em lote precisa
 * gravar uma entrada por anomalia (log_audit exige p_record_id uuid).
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  auditMutateAsync: undefined as any,
  loggerError: undefined as any,
  updateResult: { data: [] as any[], error: null as any },
}));
mocks.auditMutateAsync = vi.fn();
mocks.loggerError = vi.fn();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    error: (...a: any[]) => mocks.loggerError(...a),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock('@/hooks/useAuditLog', () => ({
  useLogAudit: () => ({ mutateAsync: mocks.auditMutateAsync }),
}));

const updateChain: any = {};
updateChain.update = () => updateChain;
updateChain.eq = () => updateChain;
updateChain.in = () => updateChain;
updateChain.select = () => ({
  maybeSingle: () => Promise.resolve(mocks.updateResult),
  then: (res: any, rej: any) => Promise.resolve(mocks.updateResult).then(res, rej),
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => updateChain },
}));

import { useReabrirAnomalia, useReabrirAnomaliasLote } from '@/hooks/useAnomaliasDetectadas';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('auditoria de anomalias (etapas 060 e 061)', () => {
  beforeEach(() => {
    mocks.auditMutateAsync.mockReset();
    mocks.loggerError.mockReset();
    mocks.updateResult = { data: [], error: null };
  });

  it('060: falha do log não bloqueia a reabertura e vai para o logger', async () => {
    mocks.updateResult = { data: [{ id: 'a1' }], error: null };
    mocks.auditMutateAsync.mockRejectedValue(new Error('log_audit timeout'));
    const { result } = renderHook(() => useReabrirAnomalia(), { wrapper });

    let retorno: any;
    await act(async () => {
      retorno = await result.current.mutateAsync({ id: 'a1', motivo: 'motivo suficiente' });
    });

    expect(retorno).toBeDefined();
    await waitFor(() => expect(mocks.loggerError).toHaveBeenCalledTimes(1));
    expect(mocks.loggerError.mock.calls[0][0]).toContain('[auditoria]');
  });

  it('061: reabertura em lote grava uma entrada de auditoria por id, sem concatenar', async () => {
    mocks.updateResult = {
      data: [
        { id: '11111111-1111-4111-8111-111111111111' },
        { id: '22222222-2222-4222-8222-222222222222' },
      ],
      error: null,
    };
    mocks.auditMutateAsync.mockResolvedValue(undefined);
    const { result } = renderHook(() => useReabrirAnomaliasLote(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        ids: ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'],
        motivo: 'motivo suficiente',
      });
    });

    await waitFor(() => expect(mocks.auditMutateAsync).toHaveBeenCalledTimes(2));
    const ids = mocks.auditMutateAsync.mock.calls.map((c: any[]) => c[0].recordId);
    expect(ids).toEqual([
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    ]);
    expect(ids.every((id: string) => !id.includes(','))).toBe(true);
    expect(mocks.auditMutateAsync.mock.calls[0][0].details).toContain('REOPEN_BATCH (2/2)');
  });
});
