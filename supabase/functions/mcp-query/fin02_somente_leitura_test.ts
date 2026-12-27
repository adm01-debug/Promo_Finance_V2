import { assertEquals } from 'jsr:@std/assert@1';
import { createHandler, escritaBloqueadaPorAmbiente, type SqlClient } from './index.ts';

// O ref de produção vem do config do projeto: um ref digitado errado no código reprova.
const config = await Deno.readTextFile(new URL('../../config.toml', import.meta.url));
const REF = /^project_id\s*=\s*"([a-z0-9]+)"/m.exec(config)![1];

/** Cliente falso que registra as opções de cada comando e como a transação terminou. */
function clienteEspiao() {
  const chamadas: Array<{ query: string; simple?: boolean }> = [];
  const fim: string[] = [];
  const client: SqlClient = {
    unsafe(query, _args, options) {
      chamadas.push({ query, simple: options?.simple });
      return Promise.resolve(query.startsWith('SET ') ? [] : [{ ok: 1 }]);
    },
    async begin(callback) {
      try {
        const resultado = await callback(client);
        fim.push('commit');
        return resultado;
      } catch (error) {
        fim.push('rollback');
        throw error;
      }
    },
  };
  return { client, chamadas, fim };
}

const BASE = { secret: 'segredo-de-teste', dbUrl: 'postgres://nao-usado' };

const SQL_ESCRITA = {
  sql: "UPDATE contas_pagar SET status = 'pago' WHERE id = '00000000-0000-0000-0000-000000000000'",
};
const SQL_LEITURA = { sql: 'SELECT 1 AS ok' };
const SQL_ADMIN_ESCRITA = {
  admin: { method: 'POST', path: 'storage/v1/bucket', body: { name: 'x' } },
};

function postar(corpo: unknown) {
  return new Request('http://local/mcp-query', {
    method: 'POST',
    headers: { 'x-mcp-secret': 'segredo-de-teste', 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

Deno.test('sem MCP_ALLOW_WRITE a escrita e recusada', async () => {
  const h = createHandler({ ...BASE, allowWrite: 'false', projetoRef: 'dev-local' });
  const r = await h(postar(SQL_ADMIN_ESCRITA));
  assertEquals(r.status, 403);
  assertEquals((await r.json()).motivo, 'somente_leitura');
});

Deno.test('em producao a escrita e recusada mesmo com MCP_ALLOW_WRITE=true', async () => {
  const h = createHandler({
    ...BASE,
    allowWrite: 'true',
    projetoRef: REF,
    producaoRef: REF,
  });
  const r = await h(postar(SQL_ADMIN_ESCRITA));
  assertEquals(r.status, 403);
  assertEquals((await r.json()).motivo, 'somente_leitura');
});

Deno.test(
  'fora de producao MCP_ALLOW_WRITE=true libera a escrita (checklist do fluxo de dev)',
  async () => {
    const h = createHandler({
      ...BASE,
      allowWrite: 'true',
      projetoRef: 'ref-de-desenvolvimento',
      producaoRef: REF,
    });
    const r = await h(postar(SQL_ADMIN_ESCRITA));
    assertEquals(r.status === 403, false);
  }
);

Deno.test('leitura continua funcionando sem MCP_ALLOW_WRITE', async () => {
  const h = createHandler({ ...BASE, allowWrite: 'false', projetoRef: 'qualquer' });
  const r = await h(postar(SQL_LEITURA));
  assertEquals(r.status === 403, false);
});

Deno.test('em producao a transacao tambem e recusada', async () => {
  const h = createHandler({
    ...BASE,
    allowWrite: 'true',
    projetoRef: REF,
    producaoRef: REF,
  });
  const r = await h(postar({ stmts_b64: btoa(JSON.stringify([SQL_ESCRITA.sql])) }));
  assertEquals(r.status, 403);
});

Deno.test('escritaBloqueadaPorAmbiente so bloqueia producao', () => {
  assertEquals(escritaBloqueadaPorAmbiente(true)?.includes('producao'), true);
  assertEquals(escritaBloqueadaPorAmbiente(false), null);
});

Deno.test('gate tambem vale para admin nao-GET e transacao', async () => {
  const h = createHandler({ ...BASE, allowWrite: 'true', projetoRef: 'x', producaoRef: 'x' });
  const admin = await h(
    postar({ admin: { method: 'POST', path: 'storage/v1/bucket/criar', body: {} } })
  );
  assertEquals(admin.status, 403);
  const tx = await h(postar({ stmts_b64: btoa(JSON.stringify([SQL_ESCRITA.sql])) }));
  assertEquals(tx.status, 403);
});

// UPDATE que a política de SQL aceita: o que barra em produção tem de ser o ref.
const UPDATE_ACEITO = "UPDATE public.profiles SET role = 'user' WHERE id = 1";

Deno.test('o ref de producao padrao e o project_id do Supabase', async () => {
  const antes = Deno.env.get('SUPABASE_URL');
  Deno.env.set('SUPABASE_URL', `https://${REF}.supabase.co`);
  try {
    const h = createHandler({ ...BASE, allowWrite: 'true' });
    for (const corpo of [
      { sql: UPDATE_ACEITO },
      SQL_ADMIN_ESCRITA,
      { stmts_b64: btoa(JSON.stringify([UPDATE_ACEITO])) },
    ]) {
      const r = await h(postar(corpo));
      assertEquals(r.status, 403);
      assertEquals((await r.json()).motivo, 'somente_leitura');
    }
  } finally {
    if (antes === undefined) Deno.env.delete('SUPABASE_URL');
    else Deno.env.set('SUPABASE_URL', antes);
  }
});

Deno.test('leitura usa protocolo de um comando so e termina em rollback', async () => {
  const { client, chamadas, fim } = clienteEspiao();
  const h = createHandler({ ...BASE, projetoRef: REF, getSql: () => client });
  const r = await h(postar(SQL_LEITURA));
  assertEquals(r.status, 200);
  assertEquals((await r.json()).count, 1);
  assertEquals(chamadas.at(-1)?.simple, false);
  assertEquals(fim, ['rollback']);
});

Deno.test('transacao usa protocolo de um comando so; escrita confirma', async () => {
  const { client, chamadas, fim } = clienteEspiao();
  const h = createHandler({ ...BASE, allowWrite: 'true', projetoRef: 'dev', getSql: () => client });
  const r = await h(postar({ stmts_b64: btoa(JSON.stringify([UPDATE_ACEITO])) }));
  assertEquals(r.status, 200);
  assertEquals(chamadas.at(-1)?.simple, false);
  assertEquals(fim, ['commit']);
});

Deno.test('admin GET nao escapa do caminho com TAB, quebra de linha ou espaco final', async () => {
  let chamou = false;
  const h = createHandler({
    ...BASE,
    serviceKey: 'chave-de-teste',
    supabaseUrl: 'http://local',
    fetchImpl: () => {
      chamou = true;
      return Promise.resolve(new Response('{}'));
    },
  });
  for (const path of [
    'storage/v1/object/public/b/.\t./.\t./functions/v1/x',
    'storage/v1/object/public/b/.\n./.\r./functions/v1/x',
    'storage/v1/object/public/b/.. ',
  ]) {
    const r = await h(postar({ admin: { method: 'GET', path } }));
    assertEquals(r.status, 400, JSON.stringify(path));
  }
  assertEquals(chamou, false);
});
