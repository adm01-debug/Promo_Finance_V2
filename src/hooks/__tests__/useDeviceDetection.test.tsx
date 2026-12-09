/**
 * Dispositivos de login: registro em `user_devices` (com IP/país do servidor),
 * alerta em `new_device_alerts` ligado ao id do dispositivo (FK) e atualização
 * de `last_seen_at` quando o aparelho já é conhecido.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  existente: null as { id: string } | null,
  ops: [] as Array<{ tabela: string; op: string; payload?: Record<string, unknown> }>,
  toastWarning: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { warning: mocks.toastWarning, success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (tabela: string) => {
    let op = 'select';
    const b: Record<string, unknown> = {};
    const finalizar = (data: unknown) => Promise.resolve({ data, error: null });
    Object.assign(b, {
      select: () => b,
      eq: () => b,
      insert: (payload: Record<string, unknown>) => {
        op = 'insert';
        mocks.ops.push({ tabela, op, payload });
        return b;
      },
      update: (payload: Record<string, unknown>) => {
        op = 'update';
        mocks.ops.push({ tabela, op, payload });
        return b;
      },
      maybeSingle: () =>
        finalizar(
          tabela === 'profiles'
            ? { email: 'a@b.c' }
            : tabela === 'user_devices'
              ? mocks.existente
              : null
        ),
      single: () => finalizar({ id: tabela === 'user_devices' ? 'dev-1' : 'alerta-1' }),
      then: (res: (v: unknown) => unknown) => finalizar(null).then(res),
    });
    return b;
  };
  return { supabase: { from: (t: string) => builder(t), functions: { invoke: mocks.invoke } } };
});

import { useDeviceDetection } from '../useDeviceDetection';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.ops = [];
  mocks.existente = null;
  mocks.invoke.mockResolvedValue({ data: {}, error: null });
});

describe('useDeviceDetection (user_devices)', () => {
  it('dispositivo novo: registra com IP/país, cria alerta com device_id e avisa o usuário', async () => {
    const { result } = renderHook(() => useDeviceDetection());

    let novo = false;
    await act(async () => {
      novo = await result.current.checkDevice('u1', { ip: '200.1.2.3', country: 'BR' });
    });

    expect(novo).toBe(true);
    const insDevice = mocks.ops.find((o) => o.tabela === 'user_devices' && o.op === 'insert');
    expect(insDevice?.payload).toMatchObject({
      user_id: 'u1',
      ip_address: '200.1.2.3',
      location_country: 'BR',
    });
    const insAlerta = mocks.ops.find((o) => o.tabela === 'new_device_alerts' && o.op === 'insert');
    expect(insAlerta?.payload).toMatchObject({
      user_id: 'u1',
      device_id: 'dev-1',
      ip_address: '200.1.2.3',
    });
    expect(mocks.toastWarning).toHaveBeenCalledWith(
      'Novo dispositivo detectado',
      expect.objectContaining({ description: expect.stringContaining('(BR)') })
    );
    expect(mocks.invoke).toHaveBeenCalledWith(
      'send-device-alert',
      expect.objectContaining({ body: expect.objectContaining({ userId: 'u1' }) })
    );
    // e-mail enviado → alerta marcado como enviado
    await vi.waitFor(() =>
      expect(
        mocks.ops.find((o) => o.tabela === 'new_device_alerts' && o.op === 'update')?.payload
      ).toMatchObject({ email_sent: true })
    );
  });

  it('IP inválido não derruba o registro: grava ip_address nulo', async () => {
    const { result } = renderHook(() => useDeviceDetection());
    await act(async () => {
      await result.current.checkDevice('u1', { ip: 'não-é-ip', country: null });
    });
    const insDevice = mocks.ops.find((o) => o.tabela === 'user_devices' && o.op === 'insert');
    expect(insDevice?.payload?.ip_address).toBeNull();
  });

  it('dispositivo conhecido: só atualiza last_seen_at, sem alerta nem e-mail', async () => {
    mocks.existente = { id: 'dev-9' };
    const { result } = renderHook(() => useDeviceDetection());

    let novo = true;
    await act(async () => {
      novo = await result.current.checkDevice('u1', { ip: '200.1.2.3' });
    });

    expect(novo).toBe(false);
    expect(mocks.ops.some((o) => o.tabela === 'user_devices' && o.op === 'insert')).toBe(false);
    expect(mocks.ops.some((o) => o.tabela === 'new_device_alerts')).toBe(false);
    const upd = mocks.ops.find((o) => o.tabela === 'user_devices' && o.op === 'update');
    expect(upd?.payload).toMatchObject({ ip_address: '200.1.2.3' });
    expect(upd?.payload).toHaveProperty('last_seen_at');
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });
});
