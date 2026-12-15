/**
 * Estatísticas (get_asaas_payment_stats), trilha da empresa (asaas_audit_trail)
 * e exportação (export_asaas_audit_csv) do Asaas.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom, mockRpc, mockAuth, mockDownload, mockToast } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  mockAuth: { isAdmin: true },
  mockDownload: vi.fn(),
  mockToast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mockAuth }));
vi.mock('@/lib/file', () => ({ downloadFile: mockDownload }));
vi.mock('sonner', () => ({ toast: mockToast }));

import {
  useAsaasAuditoriaEmpresa,
  useAsaasPaymentStats,
  useExportarAuditoriaAsaas,
} from '../useAsaasEstatisticas';
import { FILTROS_AUDITORIA_VAZIOS } from '@/lib/asaas/estatisticas';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

type Chamada = { metodo: string; args: unknown[] };

function montaTabela(data: unknown, count: number, error: unknown = null) {
  const chamadas: Chamada[] = [];
  mockFrom.mockImplementation(() => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'ilike', 'gte', 'lte', 'order', 'range']) {
      chain[m] = vi.fn((...args: unknown[]) => {
        chamadas.push({ metodo: m, args });
        return chain;
      });
    }
    chain.then = (r: (v: unknown) => unknown) => Promise.resolve({ data, error, count }).then(r);
    return chain;
  });
  return chamadas;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.isAdmin = true;
});

describe('useAsaasPaymentStats', () => {
  it('chama a RPC com a empresa e tipa o retorno', async () => {
    mockRpc.mockResolvedValue({
      data: { total_pagamentos: 4, qtd_pago: 2, total_pago: 300 },
      error: null,
    });
    const { result } = renderHook(() => useAsaasPaymentStats('emp-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockRpc).toHaveBeenCalledWith('get_asaas_payment_stats', { p_empresa_id: 'emp-1' });
    expect(result.current.data).toMatchObject({ totalPagamentos: 4, qtdPago: 2, totalPago: 300 });
  });

  it('sem empresa não consulta', () => {
    renderHook(() => useAsaasPaymentStats(undefined), { wrapper });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('propaga o erro da RPC (ex.: sem permissão)', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'permission denied for function' } });
    const { result } = renderHook(() => useAsaasPaymentStats('emp-1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('permission denied for function');
  });
});

describe('useAsaasAuditoriaEmpresa', () => {
  it('filtra pela empresa do pagamento, aplica filtros e pagina', async () => {
    const chamadas = montaTabela(
      [
        {
          id: 'a1',
          created_at: '2026-12-01T10:00:00Z',
          action: 'status_change',
          previous_status: 'PENDING',
          new_status: 'RECEIVED',
          actor: null,
          user_id: 'u1',
          details: { message: 'ok' },
          asaas_payment_id: 'p1',
          asaas_payments: { empresa_id: 'emp-1', asaas_id: 'pay_1', valor: 100 },
        },
      ],
      30
    );
    const { result } = renderHook(
      () =>
        useAsaasAuditoriaEmpresa(
          'emp-1',
          { ...FILTROS_AUDITORIA_VAZIOS, acao: '50%', statusNovo: 'RECEIVED' },
          2
        ),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFrom).toHaveBeenCalledWith('asaas_audit_trail');
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['asaas_payments.empresa_id', 'emp-1'] });
    expect(chamadas).toContainEqual({ metodo: 'ilike', args: ['action', '%50\\%%'] });
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['new_status', 'RECEIVED'] });
    expect(chamadas).toContainEqual({ metodo: 'range', args: [25, 49] });
    expect(result.current.data?.total).toBe(30);
    expect(result.current.data?.eventos[0]).toMatchObject({
      id: 'a1',
      asaas_id: 'pay_1',
      valor: 100,
      actor: 'u1',
    });
  });

  it('não-admin não consulta (RLS só libera admin)', () => {
    mockAuth.isAdmin = false;
    montaTabela([], 0);
    renderHook(() => useAsaasAuditoriaEmpresa('emp-1', FILTROS_AUDITORIA_VAZIOS, 1), { wrapper });
    expect(mockFrom).not.toHaveBeenCalled();
  });
});

describe('useExportarAuditoriaAsaas', () => {
  it('baixa o CSV com nome de empresa e data', async () => {
    mockRpc.mockResolvedValue({ data: 'created_at,action\n2026-12-01,x', error: null });
    const { result } = renderHook(() => useExportarAuditoriaAsaas('emp-1', 'Promo Brindes'), {
      wrapper,
    });
    await act(async () => {
      await result.current.mutateAsync();
    });
    expect(mockRpc).toHaveBeenCalledWith('export_asaas_audit_csv', { p_empresa_id: 'emp-1' });
    expect(mockDownload).toHaveBeenCalledTimes(1);
    const [conteudo, nome, tipo] = mockDownload.mock.calls[0] as [string, string, string];
    expect(conteudo.startsWith('﻿')).toBe(true);
    expect(nome).toMatch(/^auditoria-asaas_promo-brindes_\d{4}-\d{2}-\d{2}\.csv$/);
    expect(tipo).toContain('text/csv');
    expect(mockToast.success).toHaveBeenCalled();
  });

  it('só cabeçalho: avisa e não baixa', async () => {
    mockRpc.mockResolvedValue({ data: 'created_at,action', error: null });
    const { result } = renderHook(() => useExportarAuditoriaAsaas('emp-1', 'X'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync();
    });
    expect(mockDownload).not.toHaveBeenCalled();
    expect(mockToast.info).toHaveBeenCalled();
  });

  it('erro da RPC vira toast e não baixa', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'Acesso negado' } });
    const { result } = renderHook(() => useExportarAuditoriaAsaas('emp-1', 'X'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync().catch(() => undefined);
    });
    expect(mockDownload).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalledWith('Acesso negado');
  });
});
