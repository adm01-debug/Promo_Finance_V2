import { assertEquals } from 'jsr:@std/assert@1';
import { createHandler, escritaBloqueadaPorAmbiente } from './index.ts';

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
    projetoRef: 'bwwbeynolnnzppeuhgkcd',
    producaoRef: 'bwwbeynolnnzppeuhgkcd',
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
      producaoRef: 'bwwbeynolnnzppeuhgkcd',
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
    projetoRef: 'bwwbeynolnnzppeuhgkcd',
    producaoRef: 'bwwbeynolnnzppeuhgkcd',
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
