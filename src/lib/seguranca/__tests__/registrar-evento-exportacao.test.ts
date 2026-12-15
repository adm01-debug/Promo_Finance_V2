import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const insert = vi.fn();
const getUser = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: (...a: unknown[]) => getUser(...a) },
    from: () => ({ insert: (...a: unknown[]) => insert(...a) }),
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { registrarEventoExportacao } from '../registrar-evento-exportacao';

describe('registrarEventoExportacao', () => {
  beforeEach(() => {
    insert.mockReset();
    getUser.mockReset();
    getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'a@b.com' } } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('grava a exportação na trilha com usuário, formato e quantidade', async () => {
    insert.mockResolvedValue({ error: null });

    await registrarEventoExportacao({
      recurso: 'clientes',
      formato: 'csv',
      registros: 12,
      empresaId: 'emp-1',
    });

    expect(insert).toHaveBeenCalledTimes(1);
    const linha = insert.mock.calls[0][0] as Record<string, unknown>;
    expect(linha.action).toBe('EXPORT');
    expect(linha.user_id).toBe('u1');
    expect(linha.table_name).toBe('clientes');
    expect(linha.new_data).toMatchObject({
      formato: 'csv',
      registros: 12,
      empresa_id: 'emp-1',
      origem: 'interface',
    });
    expect(String(linha.details)).toContain('12');
  });

  it('não lança quando a trilha recusa a escrita', async () => {
    insert.mockResolvedValue({ error: { message: 'rls' } });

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
