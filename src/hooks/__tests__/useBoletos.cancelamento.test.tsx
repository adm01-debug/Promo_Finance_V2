import { describe, it, expect, vi, type Mock } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { criarQueryClient, criarWrapper, montaClienteCom } from './useAcordosParcelamento.harness';

const mockFrom = vi.fn();
const mockInvokeAsaas = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => (mockFrom as Mock)(...a) },
}));
vi.mock('@/hooks/useAsaas.helpers', () => ({
  invokeAsaas: (...a: unknown[]) => mockInvokeAsaas(...a),
}));
vi.mock('@/lib/notify', () => ({ notify: { ok: vi.fn(), err: vi.fn() } }));
vi.mock('@/lib/financeiro/registrarEvento', () => ({
  registrarEventoFinanceiro: vi.fn(async () => ({ ok: true })),
}));

import { useBoletos } from '../useBoletos';

// 1ª chamada a `boletos` é a listagem; 2ª é o select do asaas_id; 3ª é o update.
const LISTA = { data: [], error: null };
const OK = { data: null, error: null };

async function cancelar(respostas: Parameters<typeof montaClienteCom>[1], asaasFalha = false) {
  mockInvokeAsaas.mockReset();
  if (asaasFalha) mockInvokeAsaas.mockRejectedValue(new Error('Asaas recusou'));
  else mockInvokeAsaas.mockResolvedValue({});
  const escritas = montaClienteCom(mockFrom as Mock, respostas);
  const qc = criarQueryClient();
  const { result } = renderHook(() => useBoletos(), { wrapper: criarWrapper(() => qc) });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  act(() => result.current.cancelBoleto('b-1'));
  return escritas;
}

describe('useBoletos — cancelar boleto (auditoria item 38)', () => {
  it('boleto do Asaas é cancelado na origem antes de marcar cancelado no banco', async () => {
    const escritas = await cancelar({
      boletos: [LISTA, { data: { asaas_id: 'pay_123' }, error: null }, OK],
    });
    await waitFor(() =>
      expect(escritas.some((e) => e.tabela === 'boletos' && e.metodo === 'update')).toBe(true)
    );
    expect(mockInvokeAsaas).toHaveBeenCalledWith('cancelar_cobranca', { asaas_id: 'pay_123' });
    const update = escritas.find((e) => e.metodo === 'update');
    expect(update?.payload).toEqual({ status: 'cancelado' });
  });

  it('boleto sem asaas_id só muda o status local', async () => {
    const escritas = await cancelar({
      boletos: [LISTA, { data: { asaas_id: null }, error: null }, OK],
    });
    await waitFor(() => expect(escritas.some((e) => e.metodo === 'update')).toBe(true));
    expect(mockInvokeAsaas).not.toHaveBeenCalled();
  });

  it('se o Asaas recusa o cancelamento, o status local NÃO muda', async () => {
    const escritas = await cancelar(
      { boletos: [LISTA, { data: { asaas_id: 'pay_123' }, error: null }, OK] },
      true
    );
    await waitFor(() => expect(mockInvokeAsaas).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(escritas.some((e) => e.metodo === 'update')).toBe(false);
  });
});
