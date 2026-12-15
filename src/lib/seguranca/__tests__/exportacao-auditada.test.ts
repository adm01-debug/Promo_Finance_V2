/**
 * FIN-06 — a saída de dados passa por permissão e deixa trilha.
 *
 * O achado: exportToCSV/PDF/JSON baixavam a base sem checar papel e sem
 * gravar nada. Estes testes fixam o contrato: sem `relatorios.export` nada
 * é baixado; com permissão, o evento vai para audit_logs antes do download.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
const from = vi.fn();
const insert = vi.fn();
const toastError = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: (...a: unknown[]) => getSession(...a) },
    from: (...a: unknown[]) => from(...a),
  },
}));
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

type QueryResposta = { data: unknown; error: unknown };

function montarBanco(respostas: Record<string, QueryResposta>) {
  from.mockImplementation((tabela: string) => {
    const r = respostas[tabela] ?? { data: null, error: null };
    const builder: Record<string, unknown> = {};
    const encadear = () => builder;
    builder.select = encadear;
    builder.eq = encadear;
    builder.in = encadear;
    builder.insert = (valores: unknown) => {
      insert(tabela, valores);
      return Promise.resolve({ data: null, error: null });
    };
    builder.then = (ok: (v: QueryResposta) => unknown, fail?: (e: unknown) => unknown) =>
      Promise.resolve(r).then(ok, fail);
    return builder;
  });
}

const CONTEXTO = {
  recurso: 'contas_pagar',
  formato: 'csv' as const,
  linhas: 42,
  arquivo: 'contas',
};

describe('exportação auditada (FIN-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sessão sem relatorios.export não exporta e avisa o usuário', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u1', email: 'v@x' } } } });
    montarBanco({
      user_roles: { data: [{ role: 'visualizador' }], error: null },
      user_empresas: {
        data: [{ empresa_id: 'e1', role: 'visualizador', ativo: true, is_default: true }],
        error: null,
      },
      role_permissions: { data: [], error: null },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    const liberado = await prepararExportacao(CONTEXTO);

    expect(liberado).toBe(false);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('não tem permissão'));
    expect(insert).not.toHaveBeenCalled();
  });

  it('papel com relatorios.export exporta e registra a saída em audit_logs', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u2', email: 'fin@x' } } } });
    montarBanco({
      user_roles: { data: [{ role: 'financeiro' }], error: null },
      user_empresas: {
        data: [{ empresa_id: 'e9', role: 'financeiro', ativo: true, is_default: true }],
        error: null,
      },
      role_permissions: { data: [{ permissions: { name: 'relatorios.export' } }], error: null },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    const liberado = await prepararExportacao(CONTEXTO);

    expect(liberado).toBe(true);
    expect(insert).toHaveBeenCalledTimes(1);
    const [tabela, valores] = insert.mock.calls[0];
    expect(tabela).toBe('audit_logs');
    expect(valores).toMatchObject({
      action: 'export',
      table_name: 'contas_pagar',
      user_id: 'u2',
      user_email: 'fin@x',
      record_id: 'e9',
    });
    expect(valores.new_data).toMatchObject({ recurso: 'contas_pagar', formato: 'csv', linhas: 42 });
  });

  it('admin exporta sem consultar role_permissions', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u3', email: 'admin@x' } } } });
    montarBanco({
      user_roles: { data: [{ role: 'admin' }], error: null },
      user_empresas: { data: [], error: null },
      role_permissions: { data: [], error: null },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(true);
    expect(from).not.toHaveBeenCalledWith('role_permissions');
  });

  it('sem sessão a tela já protegida por rota segue exportando', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    montarBanco({});

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(true);
  });

  it('falha ao gravar a trilha não bloqueia um download já autorizado', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u4', email: 'a@x' } } } });
    montarBanco({ user_roles: { data: [{ role: 'admin' }], error: null } });
    from.mockImplementation((tabela: string) => {
      if (tabela === 'audit_logs') throw new Error('offline');
      const builder: Record<string, unknown> = {};
      builder.select = () => builder;
      builder.eq = () => builder;
      builder.in = () => builder;
      builder.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: [{ role: 'admin' }], error: null }).then(ok);
      return builder;
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(true);
    expect(toastError).not.toHaveBeenCalled();
  });
});
