/**
 * Fila de retentativas e trilha de auditoria do Asaas: saíram de stubs vazios
 * para consultas reais, isoladas pela empresa do pagamento.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom, mockInvoke, mockAuth } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockInvoke: vi.fn(),
  mockAuth: { isAdmin: true },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mockAuth }));
vi.mock('../useAsaas.helpers', () => ({ invokeAsaas: mockInvoke }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { useAsaasFila, useAsaasAuditTrail } from '../useAsaasFilaAuditoria';

type Chamada = { metodo: string; args: unknown[] };

function montaCliente(data: unknown, error: unknown = null) {
  const chamadas: Chamada[] = [];
  mockFrom.mockImplementation(() => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'limit']) {
      chain[m] = vi.fn((...args: unknown[]) => {
        chamadas.push({ metodo: m, args });
        return chain;
      });
    }
    chain.then = (r: (v: unknown) => unknown) => Promise.resolve({ data, error }).then(r);
    return chain;
  });
  return chamadas;
}

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.isAdmin = true;
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

describe('useAsaasFila', () => {
  const linhas = [
    {
      id: 'q1',
      asaas_payment_id: 'p1',
      attempts: 2,
      status: 'PENDING',
      next_retry_at: '2026-12-07T12:00:00Z',
      last_error: null,
      error_history: null,
    },
    {
      id: 'q2',
      asaas_payment_id: 'p2',
      attempts: 5,
      status: 'FAILED',
      next_retry_at: null,
      last_error: 'Pagamento sem ID Asaas',
      error_history: [{ message: 'x' }],
    },
    {
      id: 'q3',
      asaas_payment_id: 'p3',
      attempts: 1,
      status: 'completed',
      next_retry_at: null,
      last_error: null,
      error_history: null,
    },
  ];

  it('consulta a fila pela empresa do pagamento e deriva as estatísticas', async () => {
    const chamadas = montaCliente(linhas);
    const { result } = renderHook(() => useAsaasFila('emp-1', 7), { wrapper });

    await waitFor(() => expect(result.current.syncQueue).toHaveLength(3));

    expect(mockFrom).toHaveBeenCalledWith('asaas_sync_queue');
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['asaas_payments.empresa_id', 'emp-1'] });
    expect(result.current.syncQueue[0]).toMatchObject({
      payment_id: 'p1',
      max_attempts: 7,
      status: 'PENDING',
    });
    expect(result.current.syncQueue[2].status).toBe('COMPLETED');
    expect(result.current.queueStats).toEqual({ pendentes: 1, falhas: 1, sucesso: 1, total: 3 });
  });

  it('não consulta a fila para quem não é admin (RLS só libera admin)', () => {
    mockAuth.isAdmin = false;
    montaCliente(linhas);
    const { result } = renderHook(() => useAsaasFila('emp-1'), { wrapper });

    expect(mockFrom).not.toHaveBeenCalled();
    expect(result.current.queueStats.total).toBe(0);
  });

  it('reprocessar chama sincronizar_pagamento com payment_id e motivo', async () => {
    montaCliente([]);
    mockInvoke.mockResolvedValue({ success: true });
    const { result } = renderHook(() => useAsaasFila('emp-1'), { wrapper });

    await act(async () => {
      await result.current.reprocessarManual.mutateAsync({
        paymentId: 'p1',
        reason: 'conferência',
        userId: 'u1',
      });
    });

    expect(mockInvoke).toHaveBeenCalledWith('sincronizar_pagamento', {
      payment_id: 'p1',
      reason: 'conferência',
    });
  });

  it('simular chama simular_backoff com a empresa', async () => {
    montaCliente([]);
    mockInvoke.mockResolvedValue({ simulation: [{ tentativa: 1, proximo_intervalo_minutos: 30 }] });
    const { result } = renderHook(() => useAsaasFila('emp-1'), { wrapper });

    await act(async () => {
      await result.current.simularBackoff.mutateAsync();
    });

    expect(mockInvoke).toHaveBeenCalledWith('simular_backoff', { empresa_id: 'emp-1' });
  });
});

describe('useAsaasAuditTrail', () => {
  it('traz a trilha da cobrança mapeando asaas_payment_id para payment_id', async () => {
    const chamadas = montaCliente([
      {
        id: 'a1',
        asaas_payment_id: 'p1',
        action: 'MANUAL_SYNC',
        created_at: '2026-12-07T10:00:00Z',
        details: { reason: 'x', message: 'ok' },
        previous_status: 'PENDING',
        new_status: 'RECEIVED',
      },
    ]);
    const { result } = renderHook(() => useAsaasAuditTrail('emp-1', 'p1'), { wrapper });

    await waitFor(() => expect(result.current.logs).toHaveLength(1));

    expect(mockFrom).toHaveBeenCalledWith('asaas_audit_trail');
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['asaas_payments.empresa_id', 'emp-1'] });
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['asaas_payment_id', 'p1'] });
    expect(result.current.logs[0]).toMatchObject({
      payment_id: 'p1',
      action: 'MANUAL_SYNC',
      new_status: 'RECEIVED',
    });
  });

  it('sem cobrança selecionada não consulta', () => {
    montaCliente([]);
    renderHook(() => useAsaasAuditTrail('emp-1', null), { wrapper });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('propaga erro de consulta', async () => {
    montaCliente(null, { message: 'permission denied' });
    const { result } = renderHook(() => useAsaasAuditTrail('emp-1', 'p1'), { wrapper });
    await waitFor(() =>
      expect(queryClient.getQueryState(['asaas-audit-trail', 'emp-1', 'p1'])?.status).toBe('error')
    );
    expect(result.current.logs).toEqual([]);
  });
});
