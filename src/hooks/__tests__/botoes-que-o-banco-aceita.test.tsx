/**
 * Três botões pediam ao banco uma gravação que ele não aceita do navegador:
 * detectar anomalias parava antes de começar, e encerrar sessão respondia
 * "encerrada" sem encerrar nada.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const m = vi.hoisted(() => ({
  from: vi.fn(),
  invoke: vi.fn(),
  signOut: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: m.from,
    functions: { invoke: m.invoke },
    auth: { signOut: m.signOut },
    channel: () => {
      const canal = { on: () => canal, subscribe: () => canal };
      return canal;
    },
    removeChannel: vi.fn(),
  },
}));
vi.mock('@/hooks/useAuth', () => {
  const user = { id: 'u1' };
  return { useAuth: () => ({ user }) };
});
vi.mock('sonner', () => ({ toast: { success: m.success, error: m.error, info: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));

import { useAnomaliaDetectionRun } from '../useAnomaliaDetectionRun';
import { useSessions } from '../useSessions';

const SESSAO = { id: 's1', is_current: false, last_active: '2026-12-31T10:00:00Z' };
const insert = vi.fn();

/** PostgREST encadeado: leitura devolve `lidas`; depois de `update`, `alteradas`. */
function tabela(lidas: unknown, alteradas: unknown = []) {
  let resposta = lidas;
  const q: Record<string, unknown> = { insert };
  for (const nome of ['select', 'eq', 'in', 'order', 'limit', 'maybeSingle']) q[nome] = () => q;
  q.update = () => {
    resposta = alteradas;
    return q;
  };
  q.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: resposta, error: null }).then(ok);
  return q;
}

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe('detectar anomalias agora', () => {
  it('chama a detecção sem tentar criar a execução pelo navegador', async () => {
    m.from.mockImplementation(() => tabela(null));
    m.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    const { result } = renderHook(() => useAnomaliaDetectionRun(), { wrapper });

    act(() => result.current.disparar());

    await waitFor(() =>
      expect(m.invoke).toHaveBeenCalledWith('detectar-anomalias-financeiras', { body: {} })
    );
    expect(insert).not.toHaveBeenCalled();
    expect(m.error).not.toHaveBeenCalled();
  });
});

describe('encerrar sessões', () => {
  async function abrir(alteradas: unknown) {
    m.from.mockImplementation(() => tabela([SESSAO], alteradas));
    const { result } = renderHook(() => useSessions());
    await waitFor(() => expect(result.current.sessions).toHaveLength(1));
    return result;
  }

  it('não diz "encerrada" quando o banco não alterou nada', async () => {
    const result = await abrir([]);
    await act(() => result.current.revokeSession('s1'));
    expect(m.success).not.toHaveBeenCalled();
    expect(m.error).toHaveBeenCalled();
    expect(result.current.sessions).toHaveLength(1);
  });

  it('tira da lista quando o banco confirma', async () => {
    const result = await abrir([{ id: 's1' }]);
    await act(() => result.current.revokeSession('s1'));
    expect(m.success).toHaveBeenCalledWith('Sessão encerrada');
    expect(result.current.sessions).toHaveLength(0);
  });

  it('"Encerrar Outras" derruba os outros logins de verdade', async () => {
    m.signOut.mockResolvedValue({ error: null });
    const result = await abrir([]);
    await act(() => result.current.revokeAllOtherSessions());
    expect(m.signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(m.success).toHaveBeenCalled();
    expect(result.current.sessions).toHaveLength(0);
  });

  it('avisa o erro quando o servidor recusa', async () => {
    m.signOut.mockResolvedValue({ error: new Error('rede') });
    const result = await abrir([]);
    await act(() => result.current.revokeAllOtherSessions());
    expect(m.success).not.toHaveBeenCalled();
    expect(m.error).toHaveBeenCalled();
  });
});
