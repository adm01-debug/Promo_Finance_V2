import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { z } from './zod.ts';
import {
  contractVersionHeaders,
  defineContract,
  DEPRECACAO_V1_PADRAO,
  validateVersionedContract,
} from './versioned-contract.ts';

const v1 = z.object({ event: z.string().trim().min(1) }).strict();
const v2 = v1.extend({ event_id: z.string().trim().min(1) }).strict();
const options = { v1, v2, functionName: 'webhook-teste' };

Deno.test('contrato versionado mantém v1 retrocompatível por padrão', () => {
  const result = validateVersionedContract(
    new Request('https://local/webhook'),
    { event: 'created' },
    options
  );
  assertEquals(result.success, true);
  if (result.success) {
    assertEquals(result.version, 'v1');
    assertEquals(result.deprecated, true);
  }
});

Deno.test('contrato versionado aceita v2 via header', () => {
  const req = new Request('https://local/webhook', {
    headers: { 'x-contract-version': 'v2' },
  });
  const result = validateVersionedContract(
    req,
    {
      event: 'created',
      event_id: 'evt_1',
    },
    options
  );
  assertEquals(result.success, true);
  if (result.success) assertEquals(result.version, 'v2');
});

Deno.test('contrato versionado rejeita v2 incompleto com envelope 422', async () => {
  const req = new Request('https://local/webhook', {
    headers: { 'x-contract-version': 'v2' },
  });
  const result = validateVersionedContract(req, { event: 'created' }, options);
  assertEquals(result.success, false);
  if (!result.success) {
    assertEquals(result.response.status, 422);
    assertEquals((await result.response.json()).code, 'VALIDATION_ERROR');
  }
});

Deno.test('contrato versionado rejeita versão descontinuada/desconhecida', async () => {
  const req = new Request('https://local/webhook', {
    headers: { 'x-contract-version': 'v0' },
  });
  const result = validateVersionedContract(req, { event: 'created' }, options);
  assertEquals(result.success, false);
  if (!result.success) {
    assertEquals(result.response.status, 422);
    assertEquals((await result.response.json()).code, 'UNSUPPORTED_CONTRACT_VERSION');
  }
});

// E-153: os dois 422 do contrato versionado saem com CORS (sem ele o browser
// veria erro de CORS em vez do envelope) e mantêm o header de versão.
Deno.test('contrato versionado: 422 de versão desconhecida sai com CORS', () => {
  const req = new Request('https://local/webhook', {
    headers: { 'x-contract-version': 'v0', origin: 'http://localhost:5173' },
  });
  const result = validateVersionedContract(req, { event: 'created' }, options);
  assertEquals(result.success, false);
  if (!result.success) {
    assertEquals(result.response.status, 422);
    assertEquals(
      result.response.headers.get('Access-Control-Allow-Origin'),
      'http://localhost:5173'
    );
    assertEquals(result.response.headers.get('Vary'), 'Origin');
    assertEquals(result.response.headers.get('Content-Type'), 'application/json');
  }
});

Deno.test('contrato versionado: 422 de schema sai com CORS e header de versão', () => {
  const req = new Request('https://local/webhook', {
    headers: { 'x-contract-version': 'v2', origin: 'http://localhost:5173' },
  });
  const result = validateVersionedContract(req, { event: 'created' }, options);
  assertEquals(result.success, false);
  if (!result.success) {
    assertEquals(result.response.status, 422);
    assertEquals(
      result.response.headers.get('Access-Control-Allow-Origin'),
      'http://localhost:5173'
    );
    assertEquals(result.response.headers.get('X-Contract-Version'), 'v2');
  }
});

// ---------------------------------------------------------------------------
// E-173: contrato generalizado (N versões, upgrade, Deprecation/Sunset, 410).
// ---------------------------------------------------------------------------

Deno.test('E-173: v1 explícita no corpo não cai no .strict()', () => {
  const result = validateVersionedContract(
    new Request('https://local/webhook'),
    { contract_version: 'v1', event: 'created' },
    options
  );
  assertEquals(result.success, true);
  if (result.success) {
    assertEquals(result.version, 'v1');
    assertEquals(result.data, { event: 'created' });
  }
});

Deno.test('E-173: envelope {contract_version, data} é desembrulhado na v2', () => {
  const result = validateVersionedContract(
    new Request('https://local/webhook'),
    { contract_version: 'v2', data: { event: 'created', event_id: 'evt_1' } },
    options
  );
  assertEquals(result.success, true);
  if (result.success) assertEquals(result.version, 'v2');
});

Deno.test('E-173: corpo plano com campo data próprio não é tratado como envelope', () => {
  const comData = z.object({ event: z.string(), data: z.record(z.unknown()) }).strict();
  const result = validateVersionedContract(
    new Request('https://local/webhook', { headers: { 'x-contract-version': 'v2' } }),
    { event: 'x', data: { FIELDS: {} } },
    { v1: comData, v2: comData, functionName: 'webhook-teste' }
  );
  assertEquals(result.success, true);
});

Deno.test('E-173: v1 responde Deprecation @epoch (RFC 9745)', () => {
  assertEquals(contractVersionHeaders('v1'), {
    'X-Contract-Version': 'v1',
    Deprecation: '@' + Date.parse(DEPRECACAO_V1_PADRAO) / 1000,
  });
  assertEquals(contractVersionHeaders('v2'), { 'X-Contract-Version': 'v2' });
});

Deno.test('E-173: chaves extras aparecem em unknownKeys', () => {
  const tolerante = z.object({ event: z.string() }).strip();
  const result = validateVersionedContract(
    new Request('https://local/webhook'),
    { event: 'created', account: 'acc_1' },
    { v1: tolerante, v2: tolerante, functionName: 'webhook-teste' }
  );
  assertEquals(result.success, true);
  if (result.success) {
    assertEquals(result.unknownKeys, ['account']);
    assertEquals(result.data, { event: 'created' });
  }
});

const pedidoV1 = z.object({ valor: z.number() }).strict();
const pedidoV2 = z.object({ valor_centavos: z.number().int() }).strict();
const pedidoV3 = z.object({ valor_centavos: z.number().int(), moeda: z.literal('BRL') }).strict();
const SUNSET_V1 = '2027-01-31T00:00:00Z';
const contrato = defineContract({
  functionName: 'fn-teste',
  versions: { v1: pedidoV1, v2: pedidoV2, v3: pedidoV3 },
  current: 'v3',
  upgrade: {
    v1: (d) => ({ valor_centavos: Math.round(d.valor * 100) }),
    v2: (d) => ({ ...d, moeda: 'BRL' as const }),
  },
  deprecatedSince: { v1: '2026-11-25T00:00:00Z', v2: '2026-12-01T00:00:00Z' },
  sunset: { v1: SUNSET_V1 },
});
const antesDoSunset = () => Date.parse('2027-01-30T23:59:59Z');
const depoisDoSunset = () => Date.parse(SUNSET_V1);

Deno.test('E-173: defineContract sobe v1 → v2 → v3 e o handler só vê a corrente', () => {
  const result = contrato.parse(
    new Request('https://local/fn'),
    { valor: 12.34 },
    { now: antesDoSunset }
  );
  assertEquals(result.success, true);
  if (result.success) {
    assertEquals(result.version, 'v1');
    assertEquals(result.deprecated, true);
    assertEquals(result.data, { valor_centavos: 1234, moeda: 'BRL' });
    assertEquals(result.headers['X-Contract-Version'], 'v1');
    assertEquals(result.headers.Deprecation, '@' + Date.parse('2026-11-25T00:00:00Z') / 1000);
    assertEquals(result.headers.Sunset, new Date(SUNSET_V1).toUTCString());
  }
});

Deno.test('E-173: defineContract aceita a versão corrente sem Deprecation', () => {
  const req = new Request('https://local/fn', { headers: { 'x-contract-version': 'v3' } });
  const result = contrato.parse(req, { valor_centavos: 10, moeda: 'BRL' });
  assertEquals(result.success, true);
  if (result.success) {
    assertEquals(result.deprecated, false);
    assertEquals(result.headers, { 'X-Contract-Version': 'v3' });
  }
});

Deno.test(
  'E-173: depois do sunset a versão recebe 410 CONTRACT_VERSION_SUNSET com CORS',
  async () => {
    const req = new Request('https://local/fn', {
      headers: { 'x-contract-version': 'v1', origin: 'http://localhost:5173' },
    });
    const result = contrato.parse(req, { valor: 1 }, { now: depoisDoSunset });
    assertEquals(result.success, false);
    if (!result.success) {
      assertEquals(result.response.status, 410);
      assertEquals((await result.response.json()).code, 'CONTRACT_VERSION_SUNSET');
      assertEquals(result.response.headers.get('Sunset'), new Date(SUNSET_V1).toUTCString());
      assertEquals(
        result.response.headers.get('Access-Control-Allow-Origin'),
        'http://localhost:5173'
      );
    }
    // v2 não tem sunset: segue aceita na mesma data.
    const v2 = contrato.parse(
      new Request('https://local/fn', { headers: { 'x-contract-version': 'v2' } }),
      { valor_centavos: 1 },
      { now: depoisDoSunset }
    );
    assertEquals(v2.success, true);
  }
);

Deno.test('E-173: cada chamada aceita emite contract_version_usage{fn,version}', () => {
  const original = console.log;
  const linhas: string[] = [];
  console.log = (...args: unknown[]) => linhas.push(String(args[0]));
  try {
    contrato.parse(new Request('https://local/fn'), { valor: 1 }, { now: antesDoSunset });
  } finally {
    console.log = original;
  }
  const evento = linhas
    .map((l) => JSON.parse(l) as { event?: string; context?: Record<string, unknown> })
    .find((e) => e.event === 'contract_version_usage');
  assertEquals(evento?.context?.fn, 'fn-teste');
  assertEquals(evento?.context?.version, 'v1');
  assertEquals(evento?.context?.deprecated, true);
});

Deno.test('E-173: versão desconhecida lista as versões do contrato no 422', async () => {
  const req = new Request('https://local/fn', { headers: { 'x-contract-version': 'v9' } });
  const result = contrato.parse(req, {});
  assertEquals(result.success, false);
  if (!result.success) {
    assertEquals(result.response.status, 422);
    const body = await result.response.json();
    assertEquals(body.code, 'UNSUPPORTED_CONTRACT_VERSION');
    assertEquals(body.fields[0].message, 'Use v1 ou v2 ou v3');
  }
});
