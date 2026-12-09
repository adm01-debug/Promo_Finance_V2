import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom, mockInvoke } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockInvoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, functions: { invoke: mockInvoke } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useListaNotasFiscaisOCR, useProcessarNFMutation } from '../useProcessarNFOCR';

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
};

beforeEach(() => vi.clearAllMocks());

describe('useListaNotasFiscaisOCR', () => {
  it('fica desligado sem empresa e não toca no banco', () => {
    const { result } = renderHook(() => useListaNotasFiscaisOCR(undefined), {
      wrapper: wrapper(),
    });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('lê notas_fiscais_ocr filtrando por empresa_id, mais recentes primeiro', async () => {
    const eq = vi.fn();
    const order = vi.fn();
    const limit = vi.fn().mockResolvedValue({ data: [{ id: 'n1' }], error: null });
    eq.mockReturnValue({ order });
    order.mockReturnValue({ limit });
    mockFrom.mockReturnValue({ select: () => ({ eq }) });
    const { result } = renderHook(() => useListaNotasFiscaisOCR('e1'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'n1' }]));
    expect(mockFrom).toHaveBeenCalledWith('notas_fiscais_ocr');
    expect(eq).toHaveBeenCalledWith('empresa_id', 'e1');
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('não nomeia colunas no select: a lista pedia 16 que a migration A7 dropou (42703)', async () => {
    const select = vi.fn();
    const limit = vi.fn().mockResolvedValue({ data: [], error: null });
    select.mockReturnValue({ eq: () => ({ order: () => ({ limit }) }) });
    mockFrom.mockReturnValue({ select });
    const { result } = renderHook(() => useListaNotasFiscaisOCR('e1'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(select).toHaveBeenCalledWith('*');
    const pedido = String(select.mock.calls[0][0]);
    for (const dropada of [
      'chave_acesso',
      'numero',
      'serie',
      'cnpj_emitente',
      'nome_emitente',
      'emitente_cnpj',
      'emitente_nome',
      'cnpj_destinatario',
      'nome_destinatario',
      'valor_total',
      'valor_icms',
      'valor_pis',
      'valor_cofins',
      'valor_ipi',
      'data_emissao',
      'itens',
      'xml_raw',
    ]) {
      expect(pedido).not.toContain(dropada);
    }
  });

  it('propaga erro do Supabase', async () => {
    const limit = vi.fn().mockResolvedValue({ data: null, error: new Error('rls') });
    mockFrom.mockReturnValue({
      select: () => ({ eq: () => ({ order: () => ({ limit }) }) }),
    });
    const { result } = renderHook(() => useListaNotasFiscaisOCR('e1'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useProcessarNFMutation (usado também pelo ContaPagarForm)', () => {
  it('continua só disparando a Edge Function, sem consultar a lista', async () => {
    mockInvoke.mockResolvedValue({
      data: { success: true, id: 'n1', dados_extraidos: { numero_nf: '1' } },
      error: null,
    });
    const { result } = renderHook(() => useProcessarNFMutation(), { wrapper: wrapper() });
    const file = new File(['x'], 'nf.pdf', { type: 'application/pdf' });
    const r = await result.current.mutateAsync(file);
    expect(r.dados_extraidos.numero_nf).toBe('1');
    expect(mockInvoke).toHaveBeenCalledWith(
      'processar-nf-ocr',
      expect.objectContaining({ body: expect.objectContaining({ arquivo_nome: 'nf.pdf' }) })
    );
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
