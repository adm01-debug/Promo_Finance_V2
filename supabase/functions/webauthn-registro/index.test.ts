import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { expectProblem, invoke } from '../_shared/testing/contract-harness.ts';
import { handler } from './index.ts';
import { RequestSchema } from './schema.ts';

Deno.test('webauthn-registro: sem sessão responde 401', async () => {
  const r = await invoke(handler, { body: { acao: 'opcoes' } });
  expectProblem(r, { status: 401 });
});

Deno.test('webauthn-registro: GET não é aceito (405)', async () => {
  const r = await invoke(handler, { method: 'GET' });
  expectProblem(r, { status: 405, code: 'METHOD_NOT_ALLOWED' });
});

Deno.test('webauthn-registro: preflight CORS responde sem corpo', async () => {
  const r = await invoke(handler, { method: 'OPTIONS' });
  assertEquals(r.status, 200);
});

Deno.test('webauthn-registro: schema exige a ação e a resposta da passkey', () => {
  assertEquals(RequestSchema.safeParse({ acao: 'opcoes' }).success, true);
  assertEquals(RequestSchema.safeParse({ acao: 'verificar' }).success, false);
  assertEquals(RequestSchema.safeParse({ acao: 'apagar' }).success, false);
  assertEquals(
    RequestSchema.safeParse({
      acao: 'verificar',
      nome: 'Notebook',
      resposta: {
        id: 'abc',
        rawId: 'abc',
        type: 'public-key',
        clientExtensionResults: {},
        response: { clientDataJSON: 'e30', attestationObject: 'o2M' },
      },
    }).success,
    true
  );
});
