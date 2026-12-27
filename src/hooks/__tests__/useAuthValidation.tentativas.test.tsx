/**
 * R2-TOP5 — o registro de tentativa de login precisa passar pelo banco.
 *
 * O insert direto em `login_attempts` era recusado por RLS antes do login
 * ("permission denied for table login_attempts"), então nem o histórico nem o
 * bloqueio por tentativas existiam.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mocks.rpc(...a),
    from: (...a: unknown[]) => mocks.from(...a),
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
  },
}));
vi.mock('sonner', () => ({ toast: { warning: (...a: unknown[]) => mocks.warn(...a) } }));
vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { useAuthValidation } from '../useAuthValidation';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockReturnValue({ insert: mocks.insert });
});

describe('limparTentativas', () => {
  it('zera as tentativas da própria conta e o navegador não registra nada', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() => useAuthValidation());

    await act(async () => {
      await result.current.limparTentativas('alvo@empresa.com');
    });

    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith('r2top5_limpa_tentativas', {
      p_email: 'alvo@empresa.com',
    });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('falha na limpeza não interrompe o login', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    const { result } = renderHook(() => useAuthValidation());
    await expect(result.current.limparTentativas('alvo@empresa.com')).resolves.toBeUndefined();
  });
});
