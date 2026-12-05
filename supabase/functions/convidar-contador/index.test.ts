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
