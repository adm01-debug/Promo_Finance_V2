import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeSupabase, invoke, type OpcoesInvoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const TOKEN = 'scim-token-de-teste';
const BASE = '/functions/v1/scim-server/scim/v2';

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function cenario(opts: { expirado?: boolean } = {}) {
  const banco = fakeSupabase({
    tabelas: {
      scim_tokens: [
        {
          id: 'tok-1',
          token_hash: await sha256(TOKEN),
          ativo: true,
          empresa_id: 'empresa-1',
          provider_id: null,
          default_role: 'visualizador',
          expires_at: opts.expirado ? '2000-01-01T00:00:00Z' : null,
        },
      ],
    },
  });
  const handler = createHandler({ supabase: () => banco.client, env: () => undefined });
  return { handler, banco };
}

const scim = (handler: Parameters<typeof invoke>[0], opts: OpcoesInvoke) =>
  invoke(handler, {
    origin: null,
    ...opts,
    headers: { Authorization: `Bearer ${TOKEN}`, ...opts.headers },
  });

Deno.test('scim-server: discovery é público', async () => {
  const { handler } = await cenario();
  const r = await invoke(handler, { method: 'GET', path: `${BASE}/ServiceProviderConfig` });
  assertEquals(r.status, 200);
});

Deno.test('scim-server: sem token, token inválido e token expirado são 401', async () => {
  const { handler } = await cenario({ expirado: true });
  assertEquals((await invoke(handler, { method: 'GET', path: `${BASE}/Users` })).status, 401);
  const invalido = await invoke(handler, {
    method: 'GET',
    path: `${BASE}/Users`,
    headers: { Authorization: 'Bearer outro' },
  });
  assertEquals(invalido.status, 401);
  const expirado = await scim(handler, { method: 'GET', path: `${BASE}/Users` });
  assertEquals(expirado.status, 401);
  assertStringIncludes(expirado.texto, 'Token expired');
});

// E-167: corpo SCIM em Zod — tipo errado é 400 SCIM antes de qualquer escrita.
const corposInvalidos: Array<[string, string, string, unknown, string]> = [
  ['userName numérico', 'POST', 'Users', { userName: 42 }, 'userName'],
  ['emails que não é lista', 'POST', 'Users', { userName: 'a@b.c', emails: 'a@b.c' }, 'emails'],
  ['PATCH sem Operations', 'PATCH', 'Users/u-1', { schemas: [] }, 'Operations'],
  ['PATCH com Operations vazio', 'PATCH', 'Groups/g-1', { Operations: [] }, 'Operations'],
  [
    'PATCH com op ausente',
    'PATCH',
    'Users/u-1',
    { Operations: [{ path: 'active' }] },
    'Operations.0.op',
  ],
  ['members que não é lista', 'POST', 'Groups', { displayName: 'G', members: 'x' }, 'members'],
];

for (const [nome, metodo, recurso, corpo, caminho] of corposInvalidos) {
  Deno.test(`scim-server: ${nome} → 400 invalidValue`, async () => {
    const { handler, banco } = await cenario();
    const r = await scim(handler, { method: metodo, path: `${BASE}/${recurso}`, body: corpo });
    assertEquals(r.status, 400, r.texto);
    assertEquals(r.corpo.scimType, 'invalidValue');
    assertStringIncludes(r.corpo.detail, caminho);
    const escritas = banco.chamadas.filter(
      (c) => c.tipo === 'tabela' && c.operacao !== 'select' && c.alvo !== 'scim_tokens'
    );
    // Só o log de operação (scim_operations) pode ter sido escrito.
    assertEquals(
      escritas.filter((c) => !c.alvo.startsWith('scim_')).length,
      0,
      JSON.stringify(escritas)
    );
  });
}

Deno.test('scim-server: corpo que não é JSON é 400 invalidSyntax', async () => {
  const { handler } = await cenario();
  const r = await scim(handler, { method: 'POST', path: `${BASE}/Users`, rawBody: '{"userName":' });
  assertEquals(r.status, 400);
  assertEquals(r.corpo.scimType, 'invalidSyntax');
});

Deno.test('scim-server: DELETE de usuário inexistente é 404 (era 500)', async () => {
  const { handler } = await cenario();
  const r = await scim(handler, { method: 'DELETE', path: `${BASE}/Users/nao-existe` });
  assertEquals(r.status, 404);
});

Deno.test('scim-server: método sem rota no recurso é 405 (E-166)', async () => {
  const { handler } = await cenario();
  const r = await scim(handler, { method: 'POST', path: `${BASE}/Users/u-1`, body: {} });
  assertEquals(r.status, 405);
  const semId = await scim(handler, { method: 'DELETE', path: `${BASE}/Groups` });
  assertEquals(semId.status, 405);
});
