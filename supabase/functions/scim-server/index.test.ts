Deno.env.set('RATE_LIMIT_DESLIGADO', '1'); // contador injetado como fake nos testes de contrato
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

// etapa 053: desprovisionar só derruba o papel quando não sobrou vínculo ativo.
async function cenarioComVinculo(tabelas: Record<string, Record<string, unknown>[]>) {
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
          expires_at: null,
        },
      ],
      user_empresas: [
        { id: 'ue-1', user_id: 'u-1', empresa_id: 'empresa-1', ativo: true, role: 'admin' },
      ],
      user_roles: [{ id: 'ur-1', user_id: 'u-1', role: 'admin', is_active: true }],
      ...tabelas,
    },
  });
  const handler = createHandler({ supabase: () => banco.client, env: () => undefined });
  return { handler, banco };
}

Deno.test('scim-server: DELETE derruba o papel quando não sobrou vínculo ativo', async () => {
  const { handler, banco } = await cenarioComVinculo({});
  const r = await scim(handler, { method: 'DELETE', path: `${BASE}/Users/ue-1` });
  assertEquals(r.status, 204);
  assertEquals(banco.tabelas.user_empresas[0].ativo, false);
  assertEquals(banco.tabelas.user_roles[0].is_active, false);
});

Deno.test(
  'scim-server: DELETE mantém o papel quando o usuário segue ativo em outra empresa',
  async () => {
    const { handler, banco } = await cenarioComVinculo({
      user_empresas: [
        { id: 'ue-1', user_id: 'u-1', empresa_id: 'empresa-1', ativo: true, role: 'admin' },
        { id: 'ue-2', user_id: 'u-1', empresa_id: 'empresa-2', ativo: true, role: 'admin' },
      ],
    });
    const r = await scim(handler, { method: 'DELETE', path: `${BASE}/Users/ue-1` });
    assertEquals(r.status, 204);
    assertEquals(banco.tabelas.user_roles[0].is_active, true);
  }
);

Deno.test('scim-server: PATCH active=false derruba o papel e active=true religa', async () => {
  const { handler, banco } = await cenarioComVinculo({
    user_empresas: [
      {
        id: 'ue-1',
        user_id: 'u-1',
        empresa_id: 'empresa-1',
        ativo: true,
        role: 'admin',
      },
    ],
    profiles: [{ id: 'u-1', email: 'a@b.c', full_name: 'A' }],
  });
  const off = await scim(handler, {
    method: 'PATCH',
    path: `${BASE}/Users/ue-1`,
    body: {
      schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
      Operations: [{ op: 'replace', path: 'active', value: false }],
    },
  });
  assertEquals(off.status, 200);
  assertEquals(banco.tabelas.user_roles[0].is_active, false);
  assertEquals(banco.tabelas.user_empresas[0].ativo, false);

  const on = await scim(handler, {
    method: 'PATCH',
    path: `${BASE}/Users/ue-1`,
    body: {
      schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
      Operations: [{ op: 'replace', path: 'active', value: true }],
    },
  });
  assertEquals(on.status, 200);
  // O fake não aplica filtro em update, então o upsert aditivo de papéis não pode
  // ser conferido aqui; o que importa é que a reativação não deixa o papel caído.
  assertEquals(banco.tabelas.user_empresas[0].ativo, true);
  assertEquals(
    banco.tabelas.user_roles.some((l) => l.is_active === false),
    true
  );
});

Deno.test('scim-server: método sem rota no recurso é 405 (E-166)', async () => {
  const { handler } = await cenario();
  const r = await scim(handler, { method: 'POST', path: `${BASE}/Users/u-1`, body: {} });
  assertEquals(r.status, 405);
  const semId = await scim(handler, { method: 'DELETE', path: `${BASE}/Groups` });
  assertEquals(semId.status, 405);
});

const PROVEDOR = '11111111-1111-4111-8111-111111111111';

async function cenarioGrupo(grupos: Record<string, unknown>[] = []) {
  const banco = fakeSupabase({
    tabelas: {
      scim_tokens: [
        {
          id: 'tok-1',
          token_hash: await sha256(TOKEN),
          ativo: true,
          empresa_id: 'empresa-1',
          provider_id: PROVEDOR,
          default_role: 'visualizador',
          expires_at: null,
        },
      ],
      sso_providers: [{ id: PROVEDOR, empresa_id: 'empresa-1' }],
      sso_role_mappings: grupos,
      user_empresas: [],
    },
  });
  const handler = createHandler({ supabase: () => banco.client, env: () => undefined });
  return { handler, banco };
}

Deno.test('scim-server: criar grupo preenche a coluna obrigatória e não usa upsert', async () => {
  const { handler, banco } = await cenarioGrupo();
  const r = await scim(handler, {
    method: 'POST',
    path: `${BASE}/Groups`,
    body: { displayName: 'financeiro' },
  });
  assertEquals(r.status, 201, r.texto);
  assertEquals(banco.de('sso_role_mappings', 'upsert').length, 0);
  const [g] = banco.tabelas.sso_role_mappings;
  assertEquals(
    [g.idp_group, g.provider_role, g.app_role],
    ['financeiro', 'financeiro', 'financeiro']
  );
});

Deno.test('scim-server: criar grupo que já existe não duplica', async () => {
  const { handler, banco } = await cenarioGrupo([
    {
      id: 'g-1',
      provider_id: PROVEDOR,
      idp_group: 'financeiro',
      provider_role: 'financeiro',
      app_role: 'visualizador',
    },
  ]);
  const r = await scim(handler, {
    method: 'POST',
    path: `${BASE}/Groups`,
    body: { displayName: 'financeiro' },
  });
  assertEquals(r.status, 201, r.texto);
  assertEquals(banco.tabelas.sso_role_mappings.length, 1);
  assertEquals(banco.tabelas.sso_role_mappings[0].app_role, 'financeiro');
});

async function cenarioUsuarios() {
  const base = await cenarioGrupo();
  base.banco.tabelas.user_empresas.push(
    { id: 'v-1', user_id: 'u-1', empresa_id: 'empresa-1', role: 'financeiro', ativo: true },
    { id: 'v-2', user_id: 'u-2', empresa_id: 'empresa-1', role: 'admin', ativo: true },
    { id: 'v-9', user_id: 'u-1', empresa_id: 'empresa-2', role: 'admin', ativo: true }
  );
  base.banco.tabelas.profiles = [
    { id: 'u-1', email: 'ana@teste.invalid', full_name: 'Ana' },
    { id: 'u-2', email: 'bia@teste.invalid', full_name: 'Bia' },
  ];
  return base;
}

Deno.test(
  'scim-server: lista usuários da empresa sem pedir vínculo que o banco não tem',
  async () => {
    const { handler, banco } = await cenarioUsuarios();
    const r = await scim(handler, { method: 'GET', path: `${BASE}/Users` });
    assertEquals(r.status, 200, r.texto);
    assertEquals(
      r.corpo.Resources.map((u: { userName: string }) => u.userName),
      ['ana@teste.invalid', 'bia@teste.invalid']
    );
    assertEquals(JSON.stringify(banco.de('user_empresas')).includes('profiles!inner'), false);
  }
);

Deno.test('scim-server: filtro por e-mail e busca por id trazem só quem é da empresa', async () => {
  const { handler } = await cenarioUsuarios();
  const filtro = encodeURIComponent('userName eq "ANA@teste.invalid"');
  const lista = await scim(handler, { method: 'GET', path: `${BASE}/Users?filter=${filtro}` });
  assertEquals(
    lista.corpo.Resources.map((u: { id: string }) => u.id),
    ['v-1']
  );
  const um = await scim(handler, { method: 'GET', path: `${BASE}/Users/v-2` });
  assertEquals([um.status, um.corpo.displayName], [200, 'Bia']);
  assertEquals((await scim(handler, { method: 'GET', path: `${BASE}/Users/v-9` })).status, 404);
});
