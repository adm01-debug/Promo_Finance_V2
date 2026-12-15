import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const rpc = vi.fn();
const insert = vi.fn();
const getUser = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: (...a: unknown[]) => getUser(...a) },
    from: () => ({ insert: (...a: unknown[]) => insert(...a) }),
    rpc: (...a: unknown[]) => rpc(...a),
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { registrarEventoExportacao } from '../registrar-evento-exportacao';

describe('registrarEventoExportacao', () => {
  beforeEach(() => {
    rpc.mockReset();
    insert.mockReset();
    getUser.mockReset();
    getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'a@b.com' } } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('grava a exportação pela RPC log_audit, com formato e quantidade', async () => {
    rpc.mockResolvedValue({ error: null });

    await registrarEventoExportacao({
      recurso: 'clientes',
      formato: 'csv',
      registros: 12,
      empresaId: 'emp-1',
    });

    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe('log_audit');
    expect(args.p_action).toBe('EXPORT');
    expect(args.p_table_name).toBe('clientes');
    expect(args.p_new_data).toMatchObject({
      formato: 'csv',
      registros: 12,
      empresa_id: 'emp-1',
      origem: 'interface',
      usuario_id: 'u1',
    });
    expect(String(args.p_details)).toContain('12');
  });

  it('não usa INSERT direto em audit_logs (RLS de escrita fechada)', async () => {
    rpc.mockResolvedValue({ error: null });

    await registrarEventoExportacao({ recurso: 'clientes', formato: 'pdf', registros: 1 });

    expect(insert).not.toHaveBeenCalled();
  });

  it('não lança quando a trilha recusa a escrita', async () => {
    rpc.mockResolvedValue({ error: { message: 'rls' } });

    await expect(
      registrarEventoExportacao({ recurso: 'fornecedores', formato: 'pdf', registros: 3 })
    ).resolves.toBeUndefined();
  });

  it('não lança quando o cliente Supabase explode', async () => {
    getUser.mockRejectedValue(new Error('offline'));

    await expect(
      registrarEventoExportacao({ recurso: 'clientes', formato: 'csv', registros: 1 })
    ).resolves.toBeUndefined();
  });
});
