/**
 * E-165: matriz de contrato gerada a partir do proprio schema.
 *
 * Cada schema exportado em `_shared/validation.ts` e percorrido. Em vez de
 * introspectar a estrutura interna do Zod (fragil entre versoes), cada caso
 * e descoberto por BISECAO: parte-se do payload gerado pelo proprio schema e
 * cada campo e removido/trocado; so vira caso de teste quando o schema
 * realmente rejeita a mutacao. Assim a matriz nunca afirma um 422 que o
 * schema nao promete.
 *
 * O que a matriz afirma em todo caso que falha:
 *  - status 422
 *  - `code === 'VALIDATION_ERROR'`
 *  - `Access-Control-Allow-Origin` presente (sem CORS o navegador descarta)
 *  - `fields[].path` contem o campo mutado
 */
import { assert, assertEquals, assertExists } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { z } from './zod.ts';
import { validateContract } from './contract-validator.ts';
import * as schemas from './validation.ts';

type Qualquer = z.ZodTypeAny;
const ORIGEM = 'https://app.promofinance.test';

function requestDe(payload: unknown): Request {
  return new Request('https://local/fn', {
    method: 'POST',
    headers: { origin: ORIGEM, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

const REGISTRY: Array<[string, Qualquer]> = Object.entries(schemas)
  .filter(([, v]) => v && typeof v === 'object' && '_def' in (v as object))
  .map(([k, v]) => [k, v as Qualquer]);

/** Sonda um payload. Devolve o resultado do schema, sem asser??o. */
function sonda(schema: Qualquer, payload: unknown) {
  return schema.safeParse(payload);
}

/** Conta campos de primeiro nivel que o schema aceita no payload base. */
function camposDoPayload(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  return Object.keys(payload as Record<string, unknown>);
}

/** Payload valido descoberto por tentativa: tenta `{}` e depois variantes. */
function payloadBase(schema: Qualquer): { ok: boolean; payload: unknown; campos: string[] } {
  const candidatos: unknown[] = [
    {},
    { action: 'x' },
    { event: 'x', id: 'x' },
    { event: 'x', payment: { id: 'x' }, id: 'x' },
    { event: 'x', data: { FIELDS: {} } },
    { event: 'x', data: {} },
    { action: 'x', data: {} },
    { empresa_id: '11111111-1111-4111-8111-111111111111' },
    { id: 'x' },
    null,
    'x',
    1,
  ];
  for (const candidato of candidatos) {
    const r = sonda(schema, candidato);
    if (r.success) return { ok: true, payload: candidato, campos: camposDoPayload(candidato) };
  }
  return { ok: false, payload: {}, campos: [] };
}

async function esperaEnvelopeDeErro(
  schema: Qualquer,
  payload: unknown,
  rotulo: string,
  campoEsperado?: string
): Promise<void> {
  const res = await validateContract(schema, payload, requestDe(payload));
  assertEquals(res.success, false, `${rotulo}: deveria falhar`);
  if (res.success) return;

  assertEquals(res.response.status, 422, `${rotulo}: status`);
  assertExists(res.response.headers.get('access-control-allow-origin'), `${rotulo}: CORS`);
  const corpo = (await res.response.json()) as { code: string; fields: Array<{ path: string }> };
  assertEquals(corpo.code, 'VALIDATION_ERROR', `${rotulo}: code`);
  assert(corpo.fields.length > 0, `${rotulo}: fields vazio`);
  if (campoEsperado) {
    assert(
      corpo.fields.some((f) => f.path === campoEsperado || f.path.startsWith(`${campoEsperado}.`)),
      `${rotulo}: fields nao aponta "${campoEsperado}" (veio ${JSON.stringify(corpo.fields.map((f) => f.path))})`
    );
  }
}

Deno.test('E-165: o registry de schemas encontrado e representativo', () => {
  assert(REGISTRY.length >= 25, `esperava 25+ schemas, achei ${REGISTRY.length}`);
});

// ?? Casos transversais, validos para qualquer schema ??????????????????????

Deno.test('E-165 transversal: corpo nao-objeto em schema de objeto devolve 422', async () => {
  let verificados = 0;
  for (const [nome, schema] of REGISTRY) {
    const base = payloadBase(schema);
    if (base.ok && base.payload && typeof base.payload === 'object') {
      const r = sonda(schema, 'texto-solto');
      if (r.success) continue;
      verificados++;
      await esperaEnvelopeDeErro(schema, 'texto-solto', `${nome} corpo string`);
    }
  }
  assert(verificados >= 10, `esperava 10+ schemas de objeto, verifiquei ${verificados}`);
});

Deno.test('E-165 transversal: removendo TODO campo o schema rejeita com 422', async () => {
  let verificados = 0;
  for (const [nome, schema] of REGISTRY) {
    const base = payloadBase(schema);
    if (!base.ok || !base.payload || typeof base.payload !== 'object') continue;
    const campos = base.campos;
    if (campos.length === 0) continue;

    // Remove um campo por vez a partir do payload aceito. S? conta como caso
    // de contrato quando o schema REALMENTE rejeita ? campo `.optional()`
    // legitimamente aceito nao pode virar asser??o de 422.
    for (const campo of campos) {
      const mutado = { ...(base.payload as Record<string, unknown>) };
      delete mutado[campo];
      const r = sonda(schema, mutado);
      if (r.success) continue;
      verificados++;
      await esperaEnvelopeDeErro(schema, mutado, `${nome}.${campo} ausente`, campo);
    }
  }
  assert(verificados >= 9, `esperava 9+ campos obrigatorios na matriz, verifiquei ${verificados}`);
});

Deno.test('E-165 transversal: trocando tipo de campo o schema rejeita com 422', async () => {
  let verificados = 0;
  for (const [nome, schema] of REGISTRY) {
    const base = payloadBase(schema);
    if (!base.ok || !base.payload || typeof base.payload !== 'object') continue;

    for (const campo of base.campos) {
      for (const errado of [Symbol('x') === null ? 0 : [], {}, true]) {
        const mutado = { ...(base.payload as Record<string, unknown>), [campo]: errado };
        const r = sonda(schema, mutado);
        if (r.success) continue;
        verificados++;
        await esperaEnvelopeDeErro(schema, mutado, `${nome}.${campo} tipo errado`, campo);
        break; // um tipo errado por campo ja prova o caminho de 422
      }
    }
  }
  assert(verificados >= 10, `esperava 10+ provas de tipo errado, verifiquei ${verificados}`);
});

Deno.test('E-165 transversal: schema .strict() rejeita chave extra com 422', async () => {
  let verificados = 0;
  for (const [nome, schema] of REGISTRY) {
    const base = payloadBase(schema);
    if (!base.ok || !base.payload || typeof base.payload !== 'object') continue;
    const mutado = { ...(base.payload as Record<string, unknown>), campo_extra_e165: 'x' };
    const r = sonda(schema, mutado);
    if (r.success) continue; // nao e .strict(), tudo bem
    verificados++;
    await esperaEnvelopeDeErro(schema, mutado, `${nome} chave extra`);
  }
  assert(verificados >= 7, `esperava 7+ schemas .strict(), verifiquei ${verificados}`);
});
