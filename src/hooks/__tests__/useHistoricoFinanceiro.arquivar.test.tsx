/** O botão da linha arquiva o mês pela RPC; a tela nunca apaga folha nem faturamento. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, from, toastErro } = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: toastErro } }));

import { useHistoricoFinanceiro } from '../useHistoricoFinanceiro';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe('useHistoricoFinanceiro: arquivar', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['arquivarFolha', 'folha_pagamento'],
    ['arquivarFaturamento', 'faturamento_mensal'],
  ] as const)('%s chama a RPC com %s e não toca na tabela', async (acao, tabela) => {
    rpc.mockResolvedValue({ error: null });
    const { result } = renderHook(() => useHistoricoFinanceiro(), { wrapper });
    await act(() => result.current[acao].mutateAsync('id-1'));
    expect(rpc).toHaveBeenCalledWith('arquivar_competencia_financeira', {
      p_tabela: tabela,
      p_id: 'id-1',
    });
    expect(from).not.toHaveBeenCalled();
  });

  it('mostra o motivo quando o banco recusa', async () => {
    rpc.mockResolvedValue({ error: { message: 'Somente administrador ou financeiro' } });
    const { result } = renderHook(() => useHistoricoFinanceiro(), { wrapper });
    act(() => result.current.arquivarFolha.mutate('id-1'));
    await waitFor(() =>
      expect(toastErro).toHaveBeenCalledWith('Somente administrador ou financeiro')
    );
  });
});
