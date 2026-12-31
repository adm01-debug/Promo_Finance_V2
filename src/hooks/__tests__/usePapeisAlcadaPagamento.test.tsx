import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// A RLS de profiles só devolve o próprio perfil (policy "Users can view own
// profile"): ler a tabela direto mostrava UUID no lugar do nome na alçada.
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

import { supabase } from '@/integrations/supabase/client';
import { usePapeisAlcadaPagamento, useUsuariosParaAlcada } from '../usePapeisAlcadaPagamento';

const ana = 'a5868fa3-f6f7-4794-b9a7-1dc468f5512e';
const dora = '3e1f547b-36af-4fbf-a1ab-4da90b7cdcf9';
const papeis = [
  { id: '1', user_id: ana, papel: 'analista_financeiro', ativo: true, created_at: '' },
  { id: '2', user_id: dora, papel: 'diretora_financeira', ativo: true, created_at: '' },
];

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  rpc.mockReset();
  const from = vi.fn(() => ({
    select: () => ({ order: () => Promise.resolve({ data: papeis, error: null }) }),
  }));
  (supabase as unknown as { from: typeof from }).from = from;
  rpc.mockImplementation((fn: string) => {
    if (fn === 'profiles_da_alcada')
      return Promise.resolve({
        data: [
          { id: ana, email: 'ana@empresa.com', full_name: 'Ana Analista' },
          { id: dora, email: 'dora@empresa.com', full_name: 'Dora Diretora' },
        ],
        error: null,
      });
    return Promise.resolve({ data: papeis, error: null });
  });
});

describe('papeis da alçada com nome', () => {
  it('usa profiles_da_alcada, não a tabela profiles', async () => {
    const { result } = renderHook(() => usePapeisAlcadaPagamento(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(rpc).toHaveBeenCalledWith('profiles_da_alcada');
    expect(result.current.data?.map((p) => p.profile?.full_name)).toEqual([
      'Ana Analista',
      'Dora Diretora',
    ]);
  });

  it('a lista de usuários para atribuir papel também vem com nome', async () => {
    const { result } = renderHook(() => useUsuariosParaAlcada(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(result.current.data?.[0]).toMatchObject({ full_name: 'Ana Analista' });
  });
});
