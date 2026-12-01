import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { webhookPipeline } from './webhook-pipeline.ts';

const cors = { 'Access-Control-Allow-Origin': 'http://localhost:5173' };

function montar(body: string, falhas: { auth?: boolean; rate?: boolean; validate?: boolean } = {}) {
  const etapas: string[] = [];
  const executar = () =>
    webhookPipeline({
      req: new Request('https://local/webhook', { method: 'POST', body }),
      corsHeaders: cors,
      auth: (raw) => {
        etapas.push(`auth:${raw}`);
        return Promise.resolve(falhas.auth ? new Response(null, { status: 401 }) : null);
      },
      rateLimit: () => {
        etapas.push('rate');
        return Promise.resolve(falhas.rate ? new Response(null, { status: 429 }) : null);
      },
      validate: (payload) => {
        etapas.push('validate');
        return falhas.validate
          ? { success: false, response: new Response(null, { status: 422 }) }
          : { success: true, value: payload as { a: number } };
      },
    });
  return { etapas, executar };
}

Deno.test('E-171: pipeline percorre auth → rate limit → parse → validate', async () => {
  const { etapas, executar } = montar('{"a":1}');
  const r = await executar();
  assertEquals(etapas, ['auth:{"a":1}', 'rate', 'validate']);
  assertEquals(r.ok, true);
  if (r.ok) {
    assertEquals(r.validated, { a: 1 });
    assertEquals(r.rawBody, '{"a":1}');
  }
});

Deno.test('E-171: auth recusada não consome rate limit nem faz parse', async () => {
  const { etapas, executar } = montar('{', { auth: true });
  const r = await executar();
  assertEquals(etapas, ['auth:{']);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.response.status, 401);
});

Deno.test('E-171: rate limit barra antes do parse (JSON inválido nem é lido)', async () => {
  const { etapas, executar } = montar('{', { rate: true });
  const r = await executar();
  assertEquals(etapas, ['auth:{', 'rate']);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.response.status, 429);
});

Deno.test('E-171: JSON malformado vira 422 invalid_json com CORS, sem validar', async () => {
  const { etapas, executar } = montar('{');
  const r = await executar();
  assertEquals(etapas, ['auth:{', 'rate']);
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.response.status, 422);
    assertEquals(
      r.response.headers.get('Access-Control-Allow-Origin'),
      cors['Access-Control-Allow-Origin']
    );
    assertEquals((await r.response.json()).fields[0].code, 'invalid_json');
  }
});

Deno.test('E-171: falha de validação devolve a resposta do contrato', async () => {
  const { executar } = montar('{"a":1}', { validate: true });
  const r = await executar();
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.response.status, 422);
});
