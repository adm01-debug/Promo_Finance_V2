/**
 * FIN-06 — a saída de dados passa por papel e deixa trilha.
 *
 * O achado: exportToCSV/PDF/JSON baixavam a base sem checar papel e sem gravar
 * nada. Estes testes fixam o contrato: sem papel de exportação nada é baixado;
 * com papel, o evento vai para a trilha ANTES do download.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
const from = vi.fn();
const rpc = vi.fn();
const toastError = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: (...a: unknown[]) => getSession(...a) },
    from: (...a: unknown[]) => from(...a),
    rpc: (...a: unknown[]) => rpc(...a),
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
    builder.select = () => builder;
    builder.eq = () => builder;
    builder.in = () => builder;
    builder.insert = () => Promise.resolve({ data: null, error: null });
    builder.then = (ok: (v: QueryResposta) => unknown, fail?: (e: unknown) => unknown) =>
      Promise.resolve(r).then(ok, fail);
    return builder;
  });
}

function sessao(id: string, email: string) {
  getSession.mockResolvedValue({ data: { session: { user: { id, email } } } });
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
    rpc.mockResolvedValue({ data: null, error: null });
  });

  it('sessão sem papel de exportação não exporta e avisa o usuário', async () => {
    sessao('u1', 'v@x');
    montarBanco({
      user_roles: { data: [{ role: 'visualizador' }], error: null },
      user_empresas: {
        data: [{ empresa_id: 'e1', role: 'visualizador', ativo: true, is_default: true }],
        error: null,
      },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    const liberado = await prepararExportacao(CONTEXTO);

    expect(liberado).toBe(false);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('não tem permissão'));
    expect(rpc).not.toHaveBeenCalled();
  });

  it('financeiro exporta e registra a saída por log_audit', async () => {
    sessao('u2', 'fin@x');
    montarBanco({
      user_roles: { data: [{ role: 'visualizador' }], error: null },
      user_empresas: {
        data: [{ empresa_id: 'e9', role: 'financeiro', ativo: true, is_default: true }],
        error: null,
      },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    const liberado = await prepararExportacao(CONTEXTO);

    expect(liberado).toBe(true);
    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe('log_audit');
    expect(args).toMatchObject({
      p_action: 'EXPORT',
      p_table_name: 'contas_pagar',
      p_record_id: null,
    });
    expect(args.p_new_data).toMatchObject({
      recurso: 'contas_pagar',
      formato: 'csv',
      linhas: 42,
      empresa_id: 'e9',
    });
  });

  it('admin global exporta mesmo com vínculo visualizador (E-032)', async () => {
    sessao('u3', 'admin@x');
    montarBanco({
      user_roles: { data: [{ role: 'admin' }], error: null },
      user_empresas: {
        data: [{ empresa_id: 'e2', role: 'visualizador', ativo: true, is_default: true }],
        error: null,
      },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(true);
  });

  it('vínculo inativo não autoriza exportação', async () => {
    sessao('u5', 'off@x');
    montarBanco({
      user_roles: { data: [{ role: 'operacional' }], error: null },
      user_empresas: {
        data: [{ empresa_id: 'e3', role: 'financeiro', ativo: false, is_default: true }],
        error: null,
      },
    });

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('sem sessão a tela já protegida por rota segue exportando', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    montarBanco({});

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(true);
    // sem sessão não há autor para gravar: não chama a trilha
    expect(rpc).not.toHaveBeenCalled();
  });

  it('falha ao gravar a trilha não bloqueia um download já autorizado', async () => {
    sessao('u4', 'a@x');
    montarBanco({
      user_roles: { data: [{ role: 'admin' }], error: null },
      user_empresas: { data: [], error: null },
    });
    rpc.mockRejectedValue(new Error('offline'));

    const { prepararExportacao } = await import('../exportacao-auditada');
    expect(await prepararExportacao(CONTEXTO)).toBe(true);
    expect(toastError).not.toHaveBeenCalled();
  });
});
