import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { useSimulacaoRegimes } from '../useSimulacaoRegimes';

const banco = vi.hoisted(() => ({
  erro: null as null | { message: string },
  insert: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  const leitura = () => {
    const q = {
      select: () => q,
      eq: () => q,
      order: () => q,
      limit: () => Promise.resolve({ data: banco.erro ? null : [], error: banco.erro }),
      insert: banco.insert,
    };
    return q;
  };
  return { supabase: { from: leitura, functions: { invoke: vi.fn() } } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('sonner', () => ({
  toast: { error: banco.toastError, success: vi.fn(), warning: vi.fn() },
}));

const montar = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useSimulacaoRegimes({ empresaId: 'e1' }), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
};

describe('useSimulacaoRegimes — avisos e bloqueio de gravação', () => {
  beforeEach(() => {
    banco.erro = null;
    banco.insert.mockReset();
    banco.toastError.mockReset();
  });

  it('mostra as premissas de exemplo até os parâmetros serem alterados', async () => {
    const { result } = montar();
    await waitFor(() =>
      expect(result.current.resultado.alertas.join(' ')).not.toContain('Carregando')
    );
    expect(result.current.resultado.alertas[0]).toContain('Premissas de exemplo');

    act(() => result.current.setParametros({ ...result.current.parametros, margemLucro: 20 }));
    expect(result.current.resultado.alertas.join(' ')).not.toContain('Premissas de exemplo');
  });

  it('falha na leitura do histórico avisa e não deixa salvar', async () => {
    banco.erro = { message: 'falhou' };
    const { result } = montar();
    await waitFor(() =>
      expect(result.current.resultado.alertas[0]).toContain('Não foi possível ler')
    );

    act(() => result.current.salvarSimulacao.mutate());
    await waitFor(() => expect(banco.toastError).toHaveBeenCalled());
    expect(banco.insert).not.toHaveBeenCalled();
  });
});
