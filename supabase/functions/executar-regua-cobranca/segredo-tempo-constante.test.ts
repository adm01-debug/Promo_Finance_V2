// Etapa 208 (E-020): o segredo de cron deixa de ser comparado com `!==`.
// Prova que a comparação virou `segredosIguais` sem abrir caminho para segredo errado.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { handler } from './index.ts';

const SEGREDO = 'a'.repeat(64);

function prepararEnv() {
  Deno.env.set('SUPABASE_URL', 'https://exemplo.supabase.co');
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'chave-de-teste');
  Deno.env.set('REGUA_CRON_SECRET', SEGREDO);
}

Deno.test('régua: sem x-cron-secret responde 401', async () => {
  prepararEnv();
  const req = new Request('https://exemplo.test/executar-regua-cobranca', {
    method: 'POST',
    body: '{}',
  });
  const resp = await handler(req);
  assertEquals(resp.status, 401);
});

Deno.test('régua: x-cron-secret errado (mesmo comprimento) responde 401', async () => {
  prepararEnv();
  const req = new Request('https://exemplo.test/executar-regua-cobranca', {
    method: 'POST',
    headers: { 'x-cron-secret': 'b'.repeat(64) },
    body: '{}',
  });
  const resp = await handler(req);
  assertEquals(resp.status, 401);
});

Deno.test('régua: x-cron-secret de comprimento diferente responde 401', async () => {
  prepararEnv();
  const req = new Request('https://exemplo.test/executar-regua-cobranca', {
    method: 'POST',
    headers: { 'x-cron-secret': 'a' },
    body: '{}',
  });
  const resp = await handler(req);
  assertEquals(resp.status, 401);
});
