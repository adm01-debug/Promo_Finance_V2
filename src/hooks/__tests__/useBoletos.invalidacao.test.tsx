import { describe, it, expect, vi, type Mock } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import {
  criarQueryClient,
  criarWrapper,
  montaClienteCom,
} from './useAcordosParcelamento.harness';

const mockFrom = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => (mockFrom as Mock)(...a) },
}));
vi.mock('@/lib/notify', () => ({ notify: { ok: vi.fn(), err: vi.fn() } }));
vi.mock('@/lib/financeiro/registrarEvento', () => ({
  registrarEventoFinanceiro: vi.fn(async () => ({ ok: true })),
}));

import { useBoletos } from '../useBoletos';

describe('useBoletos — invalidação após escrever em boletos (etapa 167)', () => {
  it('cancelar boleto derruba a listagem, os KPIs do dashboard e as leituras de conta a receber', async () => {
    const qc = criarQueryClient();
    montaClienteCom(mockFrom as Mock, {});
    qc.setQueryData(['boletos'], []);
    qc.setQueryData(['dashboard-kpis', 'e1'], {});
    qc.setQueryData(['contas-receber'], []);
    const invalidar = vi.spyOn(qc, 'invalidateQueries');

    const { result } = renderHook(() => useBoletos(), { wrapper: criarWrapper(() => qc) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.cancelBoleto('b-1'));

    // A listagem está montada: o assert fica na chamada (o refetch limpa `isInvalidated`).
    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['boletos'] })
    );
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['dashboard-kpis'] });
    // Caches sem observador continuam marcados como invalidados.
    expect(qc.getQueryState(['dashboard-kpis', 'e1'])?.isInvalidated).toBe(true);
    expect(qc.getQueryState(['contas-receber'])?.isInvalidated).toBe(true);
  });
});