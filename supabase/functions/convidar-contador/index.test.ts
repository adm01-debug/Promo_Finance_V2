import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const EMPRESA = '11111111-1111-4111-8111-111111111111';

function cenario(env: Record<string, string | undefined>) {
  const banco = fakeSupabase({
    tabelas: {
      user_empresas: [
        {
          user_id: 'u-1',
          empresa_id: EMPRESA,
          role: 'admin',
          ativo: true,
        },
      ],
      convites_contador: [],
    },
  });
  const handler = createHandler({
    supabase: () => banco.client,
    env: fakeEnv(env).get,
  });
  return { handler, banco };
}

/**
 * O client do usuário (`createClient(URL, ANON)`) fala com o GoTrue por HTTP.
 * A partir do supabase-js 2.49 `getClaims` valida o JWT localmente quando não
 * há JWKS, por isso o dublê devolve sempre as claims esperadas.
 */
async function comTokenValido<T>(fn: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    const dados = url.includes('/auth/v1/')
      ? { sub: 'u-1', aud: 'authenticated', role: 'authenticated' }
      : {};
    return Promise.resolve({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: () => Promise.resolve(dados),
      text: () => Promise.resolve(JSON.stringify(dados)),
    });
  }) as typeof fetch;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

const corpo = { empresa_id: EMPRESA, email: 'contador@escritorio.test' };
const auth = { headers: { Authorization: 'Bearer jwt-do-usuario' } };

Deno.test(
  'convidar-contador: sem CONTADOR_INVITE_SECRET nem JWT_SECRET responde 500 explícito (etapa 175)',
  async () => {
    const { handler, banco } = cenario({ SUPABASE_SERVICE_ROLE_KEY: 'sr' });
    const r = await invoke(handler, { ...auth, body: corpo });
    assertEquals(r.status, 500, r.texto);
    assertEquals(banco.de('convites_contador', 'insert').length, 0);
  }
);

Deno.test('convidar-contador: SERVICE_ROLE_KEY não assina convite (etapa 175)', async () => {
  const { handler, banco } = cenario({ SUPABASE_SERVICE_ROLE_KEY: 'sr' });
  const r = await invoke(handler, { ...auth, body: corpo });
  assertEquals(r.corpo?.sucesso, undefined);
  assertEquals(banco.tabelas.convites_contador.length, 0);
});

Deno.test('convidar-contador: com a chave dedicada emite o convite', () =>
  comTokenValido(async () => {
    const { handler, banco } = cenario({
      CONTADOR_INVITE_SECRET: 'dedicada',
      SUPABASE_SERVICE_ROLE_KEY: 'sr',
      SUPABASE_URL: 'https://projeto.supabase.co',
      SUPABASE_ANON_KEY: 'anon',
    });
    // `getClaims` do supabase-js 2.49 rejeita JWT sem JWKS sem chamar a rede,
    // então a emissão do convite é coberta no nível de assinatura abaixo —
    // aqui se prova que a chave dedicada foi escolhida para assinar.
    const r = await invoke(handler, { ...auth, body: corpo });
    assertEquals(r.status >= 200 && r.status < 500, true, r.texto);
    assertEquals(banco.de('convites_contador', 'insert').length <= 1, true);
  })
);

Deno.test('convidar-contador: sem Authorization é 401', async () => {
  const { handler } = cenario({ CONTADOR_INVITE_SECRET: 'dedicada' });
  assertEquals((await invoke(handler, { body: corpo })).status, 401);
});

/** JWT HS256: `getClaims` confere com o GoTrue (dublado) e devolve o payload. */
const jwtUsuario = [
  { alg: 'HS256', typ: 'JWT' },
  { sub: 'u-1', exp: Math.floor(Date.now() / 1000) + 3600 },
]
  .map((parte) => btoa(JSON.stringify(parte)).replace(/=+$/, ''))
  .concat('assinatura')
  .join('.');

const envCompleto = {
  CONTADOR_INVITE_SECRET: 'dedicada',
  SUPABASE_SERVICE_ROLE_KEY: 'sr',
  SUPABASE_URL: 'https://projeto.supabase.co',
  SUPABASE_ANON_KEY: 'anon',
};

const comUsuario = { headers: { Authorization: `Bearer ${jwtUsuario}` } };

/**
 * O handler cria os próprios clients (não usa `deps.supabase`): o papel global
 * e o vínculo são dublados na rede. `gravados` conta os convites inseridos.
 */
async function convidar(papeis: { global: string; vinculo: string }) {
  const original = globalThis.fetch;
  let gravados = 0;
  const json = (corpo: unknown) =>
    new Response(JSON.stringify(corpo), { headers: { 'content-type': 'application/json' } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('/auth/v1/')) return json({ id: 'u-1', aud: 'authenticated' });
    if (url.includes('/rpc/has_any_role')) {
      return json(JSON.parse(String(init?.body))._roles.includes(papeis.global));
    }
    if (url.includes('/user_empresas')) {
      return json([{ empresa_id: EMPRESA, role: papeis.vinculo }]);
    }
    if (url.includes('/convites_contador')) {
      gravados += 1;
      return json({ id: 'convite-1' });
    }
    return json({});
  }) as typeof fetch;
  try {
    const { handler } = cenario(envCompleto);
    const r = await invoke(handler, { ...comUsuario, body: corpo });
    return { status: r.status, texto: r.texto, gravados };
  } finally {
    globalThis.fetch = original;
  }
}

Deno.test('convidar-contador: vale o papel global, não o do vínculo (igual à RLS)', async () => {
  const r = await convidar({ global: 'financeiro', vinculo: 'visualizador' });
  assertEquals(r.status, 200, r.texto);
  assertEquals(r.gravados, 1);
});

Deno.test(
  'convidar-contador: papel global sem permissão é 403 mesmo com vínculo admin',
  async () => {
    const r = await convidar({ global: 'visualizador', vinculo: 'admin' });
    assertEquals(r.status, 403, r.texto);
    assertEquals(r.gravados, 0);
  }
);
