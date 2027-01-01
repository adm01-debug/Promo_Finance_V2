Deno.env.set('RATE_LIMIT_DESLIGADO', '1'); // contador injetado como fake nos testes de contrato
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { expectProblem, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

function cenario(opts: { claims?: { sub: string; email?: string } | null } = {}) {
  const banco = fakeSupabase({
    tabelas: {
      sso_providers: [
        {
          id: 'prov-1',
          nome: 'Entra',
          tipo: 'oidc',
          slo_url: 'https://idp.test/logout',
          client_id: 'cli',
        },
      ],
    },
  });
  const handler = createHandler({
    claimsDoToken: async () =>
      opts.claims === undefined ? { sub: 'user-1', email: 'u@e.test' } : opts.claims,
    supabase: () => banco.client,
    fetch: () => Promise.reject(new Error('sem rede no teste')),
  });
  return { handler, banco };
}

const autenticado = { Authorization: 'Bearer jwt' };

Deno.test('sso-logout: 401 sem bearer e com JWT inválido', async () => {
  assertEquals((await invoke(cenario().handler, { body: {} })).status, 401);
  const r = await invoke(cenario({ claims: null }).handler, { body: {}, headers: autenticado });
  assertEquals(r.status, 401);
});

Deno.test('sso-logout: sem provider_id é 422 de contrato com CORS (E-167)', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, {
    body: { return_origin: 'https://app.test' },
    headers: autenticado,
  });
  expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['provider_id'] });
  assertEquals(banco.chamadas.length, 0);
});

Deno.test('sso-logout: return_origin que não é URL é 422', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, {
    body: { provider_id: 'prov-1', return_origin: 'texto solto' },
    headers: autenticado,
  });
  expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['return_origin'] });
});

Deno.test('sso-logout: provider inexistente é 404', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, { body: { provider_id: 'nao-existe' }, headers: autenticado });
  assertEquals(r.status, 404);
});

Deno.test('sso-logout: monta a URL de SLO e audita', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, {
    body: { provider_id: 'prov-1', return_origin: 'https://app.promo-finance.com' },
    headers: autenticado,
  });
  assertEquals(r.status, 200);
  const url = new URL(r.corpo.logout_url);
  assertEquals(url.origin + url.pathname, 'https://idp.test/logout');
  assertEquals(
    url.searchParams.get('post_logout_redirect_uri'),
    'https://app.promo-finance.com/auth?slo=ok'
  );
  assertEquals(banco.de('audit_logs', 'insert').length, 1);
});

Deno.test('sso-logout: registra a saída com o tipo de evento, obrigatório no banco', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, { body: { provider_id: 'prov-1' }, headers: autenticado });
  assertEquals(r.status, 200, r.texto);
  assertEquals(banco.tabelas.sso_login_attempts[0].event_type, 'logout');
});
