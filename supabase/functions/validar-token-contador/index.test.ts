Deno.env.set('RATE_LIMIT_DESLIGADO', '1'); // contador injetado como fake nos testes de contrato
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { create } from 'https://deno.land/x/djwt@v3.0.2/mod.ts';
import {
  expectProblem,
  fakeEnv,
  fakeSupabase,
  invoke,
} from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const SEGREDO = 'segredo-convite-contador-de-teste';
const EMPRESA = 'empresa-1';
const TOKEN_CRU = 'token-cru-do-convite';

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function jwt(payload: Record<string, unknown>, segredo = SEGREDO) {
  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
  return await create({ alg: 'HS256', typ: 'JWT' }, payload, chave);
}

async function cenario(
  env: Record<string, string | undefined> = { CONTADOR_INVITE_SECRET: SEGREDO },
  extra: Partial<NonNullable<Parameters<typeof fakeSupabase>[0]>> = {}
) {
  const banco = fakeSupabase({
    ...extra,
    tabelas: {
      convites_contador: [
        {
          id: 'conv-1',
          empresa_id: EMPRESA,
          email: 'contador@escritorio.test',
          token_hash: await sha256Hex(TOKEN_CRU),
          expires_at: '2999-01-01T00:00:00Z',
          accepted_at: null,
          revoked_at: null,
        },
      ],
      empresas: [
        {
          id: EMPRESA,
          razao_social: 'Empresa Teste Ltda',
          cnpj: '00000000000191',
        },
      ],
    },
  });
  return {
    handler: createHandler({
      supabase: () => banco.client,
      env: fakeEnv(env).get,
    }),
    banco,
  };
}

const valido = () =>
  jwt({
    role: 'contador_readonly',
    sub: TOKEN_CRU,
    empresa_id: EMPRESA,
    exp: Date.now() / 1000 + 600,
  });

Deno.test('validar-token-contador: token ausente ou curto é 422 de contrato', async () => {
  const { handler } = await cenario();
  expectProblem(await invoke(handler, { body: {} }), {
    status: 422,
    code: 'VALIDATION_ERROR',
    fieldPaths: ['token'],
  });
  expectProblem(await invoke(handler, { body: { token: 'curto' } }), {
    status: 422,
    fieldPaths: ['token'],
  });
});

Deno.test('validar-token-contador: assinatura com outra chave é 401 (E-166)', async () => {
  const { handler, banco } = await cenario();
  const forjado = await jwt(
    { role: 'contador_readonly', sub: TOKEN_CRU, empresa_id: EMPRESA },
    'chave-do-atacante-qualquer'
  );
  assertEquals((await invoke(handler, { body: { token: forjado } })).status, 401);
  assertEquals(banco.chamadas, []);
});

Deno.test('validar-token-contador: sem nenhuma chave configurada falha fechado (401)', async () => {
  const { handler, banco } = await cenario({});
  assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 401);
  assertEquals(banco.chamadas, []);
});

Deno.test('validar-token-contador: com a chave dedicada, a service role não valida', async () => {
  const { handler } = await cenario({
    CONTADOR_INVITE_SECRET: SEGREDO,
    SUPABASE_SERVICE_ROLE_KEY: 'sr',
  });
  const comServiceRole = await jwt(
    { role: 'contador_readonly', sub: TOKEN_CRU, empresa_id: EMPRESA },
    'sr'
  );
  assertEquals((await invoke(handler, { body: { token: comServiceRole } })).status, 401);
});

Deno.test('validar-token-contador: papel diferente de contador_readonly é 403', async () => {
  const { handler } = await cenario();
  const outro = await jwt({
    role: 'admin',
    sub: TOKEN_CRU,
    empresa_id: EMPRESA,
  });
  assertEquals((await invoke(handler, { body: { token: outro } })).status, 403);
});

Deno.test('validar-token-contador: convite válido devolve a empresa e marca o aceite', async () => {
  const { handler, banco } = await cenario();
  const r = await invoke(handler, { body: { token: await valido() } });
  assertEquals(r.status, 200, r.texto);
  assertEquals(r.corpo.empresa.razao_social, 'Empresa Teste Ltda');
  assertEquals(typeof banco.tabelas.convites_contador[0].accepted_at, 'string');
});

Deno.test('validar-token-contador: convite revogado é 403', async () => {
  const { handler, banco } = await cenario();
  banco.tabelas.convites_contador[0].revoked_at = '2026-01-01T00:00:00Z';
  assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 403);
});

Deno.test(
  'validar-token-contador: sem a chave dedicada só resta SUPABASE_JWT_SECRET (etapa 175)',
  async () => {
    const { handler } = await cenario({
      SUPABASE_JWT_SECRET: SEGREDO,
      SUPABASE_SERVICE_ROLE_KEY: 'sr',
    });
    // legado datado continua válido até o último convite pendente expirar
    assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 200);
  }
);

Deno.test(
  'validar-token-contador: SERVICE_ROLE_KEY sozinha não valida convite (etapa 175)',
  async () => {
    const { handler, banco } = await cenario({
      SUPABASE_SERVICE_ROLE_KEY: SEGREDO,
    });
    assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 401);
    assertEquals(banco.chamadas, []);
  }
);

Deno.test(
  'validar-token-contador: o mesmo link serve de novo dentro do prazo, sem regravar o aceite (FIN-21)',
  async () => {
    const { handler, banco } = await cenario();
    assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 200);
    const primeiroAceite = banco.tabelas.convites_contador[0].accepted_at;
    const segunda = await invoke(handler, { body: { token: await valido() } });
    assertEquals(segunda.status, 200, segunda.texto);
    assertEquals(banco.tabelas.convites_contador[0].accepted_at, primeiroAceite);
  }
);

Deno.test('validar-token-contador: convite expirado é 403 mesmo já aceito', async () => {
  const { handler, banco } = await cenario();
  banco.tabelas.convites_contador[0].accepted_at = '2026-12-01T00:00:00Z';
  banco.tabelas.convites_contador[0].expires_at = '2026-01-01T00:00:00Z';
  assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 403);
});

Deno.test('validar-token-contador: falha ao gravar o aceite não libera o painel', async () => {
  const { handler } = await cenario(undefined, {
    erros: { 'convites_contador.update': { message: 'falha', code: '57014' } },
  });
  assertEquals((await invoke(handler, { body: { token: await valido() } })).status, 500);
});
