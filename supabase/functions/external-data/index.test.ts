import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

function cenario(
  opts: {
    usuario?: boolean;
    empresaAtiva?: boolean;
    env?: Record<string, string>;
    /** Vínculos do usuário (padrão: admin ativo na empresa-1). */
    vinculos?: Array<{ empresa_id: string; ativo: boolean; papel?: string }>;
  } = {}
) {
  const externos: string[] = [];
  const local = fakeSupabase({
    tabelas: {
      user_empresas:
        opts.empresaAtiva === false
          ? []
          : (opts.vinculos ?? [{ empresa_id: 'empresa-1', ativo: true }]),
      // Padrão dos testes: usuário admin (o cenário de papel negado é explícito).
      ...(opts.vinculos === undefined ? { user_roles: [{ role: 'admin' }] } : {}),
    },
    auth: {
      getUser: async () =>
        opts.usuario === false
          ? { data: { user: null }, error: { message: 'invalid JWT' } }
          : { data: { user: { id: 'user-1' } }, error: null },
    },
  });
  const handler = createHandler({
    env: fakeEnv(opts.env ?? {}).get,
    clientDoUsuario: () => local.client,
    clientExterno: (url) => {
      externos.push(url);
      return fakeSupabase().client;
    },
  });
  return { handler, externos };
}

const path = '/external-data?tabela=clientes';
const autenticado = { Authorization: 'Bearer jwt-do-usuario' };

Deno.test('external-data: sem bearer é 401 (E-166)', async () => {
  const { handler, externos } = cenario();
  assertEquals((await invoke(handler, { method: 'GET', path })).status, 401);
  assertEquals(externos, []);
});

Deno.test('external-data: JWT inválido é 401 e não abre o banco externo', async () => {
  const { handler, externos } = cenario({ usuario: false });
  assertEquals((await invoke(handler, { method: 'GET', path, headers: autenticado })).status, 401);
  assertEquals(externos, []);
});

Deno.test('external-data: usuário sem empresa ativa é 403', async () => {
  const { handler, externos } = cenario({ empresaAtiva: false });
  assertEquals((await invoke(handler, { method: 'GET', path, headers: autenticado })).status, 403);
  assertEquals(externos, []);
});

Deno.test(
  'external-data: usuário sem papel de cadastro é 403 e não abre o banco externo (FIN-01)',
  async () => {
    const { handler, externos } = cenario({
      vinculos: [{ empresa_id: 'empresa-1', ativo: true }],
    });
    const r = await invoke(handler, { method: 'GET', path, headers: autenticado });
    assertEquals(r.status, 403);
    assertEquals(externos, []);
  }
);

Deno.test(
  'external-data: papel do vínculo é suficiente mesmo sem user_roles (FIN-01)',
  async () => {
    const { handler } = cenario({
      vinculos: [{ empresa_id: 'empresa-1', ativo: true, papel: 'financeiro' }],
    });
    const r = await invoke(handler, { method: 'GET', path, headers: autenticado });
    assertEquals(r.status, 200);
  }
);

Deno.test('external-data: tabela fora da lista é 422', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, {
    method: 'GET',
    path: '/external-data?tabela=auth.users',
    headers: autenticado,
  });
  assertEquals(r.status, 422);
  assertEquals(r.corpo.code, 'VALIDATION_ERROR');
});

Deno.test(
  'external-data: segredo externo ausente devolve fallback vazio sem conectar',
  async () => {
    const { handler, externos } = cenario();
    const r = await invoke(handler, { method: 'GET', path, headers: autenticado });
    assertEquals(r.status, 200);
    assertEquals(r.corpo.fallback, true);
    assertEquals(r.corpo.missing_secrets, [
      'EXTERNAL_SUPABASE_URL',
      'EXTERNAL_SUPABASE_SERVICE_KEY',
    ]);
    assertEquals(externos, []);
  }
);

Deno.test(
  'external-data: consulta externa usa count planned (exact estourava o timeout do gateway)',
  async () => {
    const capturado: unknown[] = [];
    const base = fakeSupabase({
      tabelas: {
        user_empresas: [{ empresa_id: 'empresa-1', ativo: true }],
        user_roles: [{ role: 'admin' }],
      },
      auth: {
        getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }),
      },
    });
    const cliente = new Proxy(base.client, {
      get(alvo, prop) {
        if (prop !== 'from') return Reflect.get(alvo, prop);
        return (tabela: string) => {
          const q = (alvo as { from: (t: string) => unknown }).from(tabela);
          const selectOriginal = (q as { select: (...a: unknown[]) => unknown }).select;
          (q as { select: (...a: unknown[]) => unknown }).select = (...args: unknown[]) => {
            if (tabela === 'companies') capturado.push(args[1]);
            return selectOriginal.apply(q, args);
          };
          return q;
        };
      },
    });
    const handler = createHandler({
      env: fakeEnv({
        EXTERNAL_SUPABASE_URL: 'https://externo.exemplo',
        EXTERNAL_SUPABASE_SERVICE_KEY: 'chave-externa',
      }).get,
      clientDoUsuario: () => base.client,
      clientExterno: () => cliente,
    });
    const r = await invoke(handler, { method: 'GET', path, headers: autenticado });
    assertEquals(r.status, 200);
    assertEquals((capturado[0] as { count?: string }).count, 'planned');
  }
);
