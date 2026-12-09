import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  resultado: { data: [] as unknown, error: null as unknown },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u-1' } }) }));
vi.mock('@/hooks/useIpMaskPreference', () => ({ useIpMaskPreference: () => ({ enabled: false }) }));

import { MfaSessoesPanel } from '../MfaSessoesPanel';

function cadeia() {
  const c: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'limit']) c[m] = vi.fn(() => c);
  c.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) =>
    Promise.resolve(mocks.resultado).then(ok, erro);
  return c;
}

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const emHoras = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockImplementation(() => cadeia());
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('MfaSessoesPanel', () => {
  it('sem registros: explica quando a verificação aparece', async () => {
    mocks.resultado = { data: [], error: null };
    render(<MfaSessoesPanel />, { wrapper });
    expect(await screen.findByText(/Nenhuma verificação registrada/)).toBeInTheDocument();
    expect(mocks.from).toHaveBeenCalledWith('mfa_sessions');
  });

  it('mostra sessão ativa com prazo e as expiradas em "Anteriores"', async () => {
    mocks.resultado = {
      data: [
        {
          id: 's1',
          factor_id: 'f-1',
          verified: true,
          verified_at: emHoras(-1),
          expires_at: emHoras(7),
          ip_address: '203.0.113.9',
          user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36',
          created_at: emHoras(-1),
        },
        {
          id: 's2',
          factor_id: 'f-1',
          verified: true,
          verified_at: emHoras(-30),
          expires_at: emHoras(-22),
          ip_address: null,
          user_agent: null,
          created_at: emHoras(-30),
        },
      ],
      error: null,
    };
    render(<MfaSessoesPanel fatores={[{ id: 'f-1', friendly_name: 'Authy' }]} />, { wrapper });
    expect(await screen.findByText(/Ativa · expira em/)).toBeInTheDocument();
    expect(screen.getAllByText(/Authy/).length).toBe(2);
    expect(screen.getByText(/Chrome em Windows/)).toBeInTheDocument();
    expect(screen.getByText(/IP 203\.0\.113\.9/)).toBeInTheDocument();
    expect(screen.getByText('Anteriores')).toBeInTheDocument();
    expect(screen.getByText('Expirada')).toBeInTheDocument();
  });

  it('erro de leitura não vira "nenhuma verificação": mostra o erro com nova tentativa', async () => {
    mocks.resultado = { data: null, error: new Error('rls') };
    render(<MfaSessoesPanel />, { wrapper });
    expect(
      await screen.findByText(/Não foi possível carregar as verificações/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma verificação registrada/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });
});
