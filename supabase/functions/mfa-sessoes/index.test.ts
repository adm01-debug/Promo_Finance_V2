import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { expectProblem, invoke } from '../_shared/testing/contract-harness.ts';
import { handler } from './index.ts';
import { RequestSchema } from './schema.ts';

Deno.test('mfa-sessoes: sem sessão responde 401', async () => {
  const r = await invoke(handler, {
    body: { acao: 'registrar', factor_id: '11111111-1111-4111-8111-111111111111' },
  });
  expectProblem(r, { status: 401 });
});

Deno.test('mfa-sessoes: GET não é aceito (405)', async () => {
  const r = await invoke(handler, { method: 'GET' });
  expectProblem(r, { status: 405, code: 'METHOD_NOT_ALLOWED' });
});

Deno.test('mfa-sessoes: schema exige factor_id em UUID', () => {
  assertEquals(
    RequestSchema.safeParse({
      acao: 'registrar',
      factor_id: '11111111-1111-4111-8111-111111111111',
    }).success,
    true
  );
  assertEquals(RequestSchema.safeParse({ acao: 'registrar', factor_id: 'x' }).success, false);
  assertEquals(RequestSchema.safeParse({ acao: 'listar' }).success, false);
});
