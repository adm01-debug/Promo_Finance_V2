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

describe('logLoginAttempt (R2-TOP5)', () => {
  it('não escreve em login_attempts: antes do login o RLS recusaria o insert', async () => {
    mocks.rpc.mockResolvedValue({ data: [{ bloqueado: false, tentativas: 1 }], error: null });
    const { result } = renderHook(() => useAuthValidation());

    await act(async () => {
      await result.current.logLoginAttempt('alvo@empresa.com', false, 'senha incorreta');
    });

    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith(
      'r2top5_registra_tentativa_falha',
      expect.objectContaining({ p_email: 'alvo@empresa.com' })
    );
  });

  it('avisa o usuário quando o banco informa bloqueio', async () => {
    mocks.rpc.mockResolvedValue({
      data: [{ bloqueado: true, tentativas: 5, motivo: 'Possível ataque de força bruta' }],
      error: null,
    });
    const { result } = renderHook(() => useAuthValidation());

    await act(async () => {
      await result.current.logLoginAttempt('alvo@empresa.com', false, 'senha incorreta');
    });

    expect(mocks.warn).toHaveBeenCalledWith('Possível ataque de força bruta');
  });

  it('login bem-sucedido zera o contador em vez de gravar sucesso', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() => useAuthValidation());

    await act(async () => {
      await result.current.logLoginAttempt('alvo@empresa.com', true);
    });

    expect(mocks.rpc).toHaveBeenCalledWith('r2top5_limpa_tentativas', {
      p_email: 'alvo@empresa.com',
    });
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      'r2top5_registra_tentativa_falha',
      expect.anything()
    );
  });

  it('não avisa bloqueio quando o registro falha (falha aberta)', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    const { result } = renderHook(() => useAuthValidation());

    await act(async () => {
      await result.current.logLoginAttempt('alvo@empresa.com', false, 'senha incorreta');
    });

    expect(mocks.warn).not.toHaveBeenCalled();
  });
});
