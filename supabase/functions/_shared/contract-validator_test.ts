import { assert, assertEquals } from 'jsr:@std/assert@1';
import { z } from './zod.ts';
import { validateContract } from './contract-validator.ts';
import { VALIDATION_ERROR_CODE } from './contract-response.ts';

const Schema = z.object({ empresa_id: z.string().uuid() });

function reqDe(origin: string) {
  return new Request('https://exemplo.test/fn', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
  });
}

Deno.test('422 sai com CORS da origem permitida (E-153)', async () => {
  const req = reqDe('http://localhost:5173');
  const r = await validateContract(Schema, { empresa_id: 'nao-e-uuid' }, req);
  assert(!r.success);
  assertEquals(r.response.status, 422);
  assertEquals(r.response.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173');
  assertEquals(r.response.headers.get('Vary'), 'Origin');
  const corpo = await r.response.json();
  assertEquals(corpo.code, VALIDATION_ERROR_CODE);
  assertEquals(corpo.fields[0].path, 'empresa_id');
});

Deno.test('origem fora da allowlist nao recebe echo do Origin', async () => {
  const r = await validateContract(Schema, { empresa_id: 'x' }, reqDe('https://atacante.test'));
  assert(!r.success);
  const allow = r.response.headers.get('Access-Control-Allow-Origin');
  assert(allow !== 'https://atacante.test');
  assert(allow !== null);
});

Deno.test('sem req o 422 continua com CORS da origem primaria', async () => {
  const r = await validateContract(Schema, {});
  assert(!r.success);
  assertEquals(r.response.status, 422);
  assert(r.response.headers.get('Access-Control-Allow-Origin') !== null);
});

Deno.test('payload valido nao gera resposta', async () => {
  const r = await validateContract(
    Schema,
    { empresa_id: crypto.randomUUID() },
    reqDe('http://localhost:5173')
  );
  assert(r.success);
});
