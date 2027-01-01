/** Mapear grupo do SSO a papel: `provider_role` é obrigatória no banco e não ia no envio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const m = vi.hoisted(() => ({ insert: vi.fn(), erroDelete: null as { message: string } | null }));
vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: () => ({
      delete: () => ({ eq: () => Promise.resolve({ error: m.erroDelete }) }),
      insert: m.insert,
    }),
  },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { useSaveSSORoleMappings } from '@/hooks/useSSO';

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}
const ENVIO = {
  providerId: 'p1',
  mappings: [{ idp_group: 'Contas', app_role: 'financeiro' as const }],
};

beforeEach(() => {
  m.insert.mockReset().mockResolvedValue({ error: null });
  m.erroDelete = null;
});

describe('salvar mapeamentos do SSO', () => {
  it('envia o nome do grupo na coluna obrigatória', async () => {
    const { result } = renderHook(() => useSaveSSORoleMappings(), { wrapper });
    await act(() => result.current.mutateAsync(ENVIO));
    expect(m.insert).toHaveBeenCalledWith([
      {
        idp_group: 'Contas',
        app_role: 'financeiro',
        provider_id: 'p1',
        provider_role: 'Contas',
        ordem: 0,
      },
    ]);
  });

  it('se não deu para limpar os antigos, não insere por cima', async () => {
    m.erroDelete = { message: 'recusado' };
    const { result } = renderHook(() => useSaveSSORoleMappings(), { wrapper });
    act(() => result.current.mutate(ENVIO));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(m.insert).not.toHaveBeenCalled();
  });
});
