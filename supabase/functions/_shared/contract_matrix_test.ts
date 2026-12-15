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
import { assertSnapshot } from 'https://deno.land/std@0.224.0/testing/snapshot.ts';
import { z } from './zod.ts';
import { validateContract } from './contract-validator.ts';
import * as schemas from './validation.ts';
import { invoke } from './testing/contract-harness.ts';
import { pastaFixtures, REGISTRY as REGISTRO_FUNCOES } from './testing/contracts.registry.ts';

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
  // E-169 tirou o .strict() da raiz de 6 schemas de webhook (Asaas, Bitrix24 e
  // WhatsApp, v1/v2): payload real traz chave extra e não pode virar 422.
  assert(verificados >= 4, `esperava 4+ schemas .strict(), verifiquei ${verificados}`);
});

// ── E-165 por função: handler REAL de cada entrada do registry (E-163) ──────
//
// Parte da primeira fixture válida (E-164) e muta campo a campo. Só vira caso
// a mutação que o próprio `RequestSchema` rejeita (bisseção, como acima); aí
// o handler real, montado com os fakes do harness e autenticado, tem de
// responder 422 + CORS + `VALIDATION_ERROR` + `fields[].path` no campo
// mutado. O corpo de cada 422 vai para snapshot: mudança de mensagem ou de
// caminho de erro aparece no diff da PR.
//
// Atualizar snapshots: deno task test:contracts:update

type Corpo = Record<string, unknown>;
interface Caso {
  rotulo: string;
  bruto: string;
  contentType: string;
  campo: string;
}

const TROCAS_DE_TIPO: unknown[] = [12345, 'texto', true, null, [], {}];

function tipoDe(v: unknown): string {
  return v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
}

function casosDoSchema(schema: z.ZodTypeAny, base: Corpo, aceitaForm = false): Caso[] {
  const casos: Caso[] = [];
  const rejeita = (c: unknown) => !schema.safeParse(c).success;
  const json = (rotulo: string, corpo: unknown, campo: string) =>
    casos.push({ rotulo, bruto: JSON.stringify(corpo), contentType: 'application/json', campo });

  for (const [campo, valor] of Object.entries(base)) {
    const semCampo = { ...base };
    delete semCampo[campo];
    if (rejeita(semCampo)) json(`${campo} ausente`, semCampo, campo);

    const troca = TROCAS_DE_TIPO.find(
      (t) => tipoDe(t) !== tipoDe(valor) && rejeita({ ...base, [campo]: t })
    );
    if (troca !== undefined) {
      json(`${campo} com tipo ${tipoDe(troca)}`, { ...base, [campo]: troca }, campo);
    }

    if (typeof valor === 'string') {
      for (const vazio of ['', '   ']) {
        if (rejeita({ ...base, [campo]: vazio })) {
          json(`${campo} = ${JSON.stringify(vazio)}`, { ...base, [campo]: vazio }, campo);
        }
      }
    }
    if (Array.isArray(valor) && rejeita({ ...base, [campo]: [] })) {
      json(`${campo} = []`, { ...base, [campo]: [] }, campo);
    }
    // Um nível abaixo: objeto aninhado sem cada chave obrigatória.
    if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
      for (const sub of Object.keys(valor as Corpo)) {
        const aninhado = { ...(valor as Corpo) };
        delete aninhado[sub];
        const mutado = { ...base, [campo]: aninhado };
        if (rejeita(mutado)) json(`${campo}.${sub} ausente`, mutado, `${campo}.${sub}`);
      }
    }
  }

  const comExtra = { ...base, campo_extra_e165: 'x' };
  if (rejeita(comExtra)) json('chave extra (.strict)', comExtra, '');

  // Transversais: o corpo nem chega ao schema.
  const bruto = JSON.stringify(base);
  casos.push(
    {
      rotulo: 'JSON truncado',
      bruto: bruto.slice(0, -3),
      contentType: 'application/json',
      campo: '$',
    },
    { rotulo: 'corpo vazio', bruto: '', contentType: 'application/json', campo: '$' },
    {
      rotulo: 'Content-Type form-urlencoded',
      bruto: new URLSearchParams({ payload: 'x' }).toString(),
      contentType: 'application/x-www-form-urlencoded',
      // E-170: quem lê form-urlencoded (kind `form`) parseia o corpo e o 422
      // aponta os campos do schema, não `$`.
      campo: aceitaForm ? '' : '$',
    }
  );
  return casos;
}

async function primeiraFixture(nome: string): Promise<Corpo> {
  const pasta = pastaFixtures(nome);
  const nomes: string[] = [];
  for await (const e of Deno.readDir(pasta)) if (e.name.endsWith('.json')) nomes.push(e.name);
  nomes.sort();
  return JSON.parse(await Deno.readTextFile(new URL(nomes[0], pasta)));
}

const TRANSVERSAIS = new Set(['JSON truncado', 'corpo vazio', 'Content-Type form-urlencoded']);

for (const entrada of REGISTRO_FUNCOES.filter((e) => e.contrato)) {
  const contrato = entrada.contrato!;
  Deno.test(`E-165 ${entrada.name}: matriz de contrato no handler real`, async (t) => {
    const schema = await contrato.schema();
    const base = await primeiraFixture(entrada.name);
    const casos = casosDoSchema(schema, base, entrada.kind === 'form');
    const obrigatorios = Object.keys(base).filter((c) => {
      const sem = { ...base };
      delete sem[c];
      return !schema.safeParse(sem).success;
    });
    for (const campo of obrigatorios) {
      assert(
        casos.some((c) => c.campo === campo),
        `${entrada.name}: campo obrigatório ${campo} sem caso`
      );
    }

    for (const caso of casos) {
      const { handler, autenticar, path } = await contrato.montar();
      const r = await invoke(handler, {
        path,
        rawBody: caso.bruto,
        headers: { 'content-type': caso.contentType, ...(await autenticar(caso.bruto)) },
      });
      const rotulo = `${entrada.name} [${caso.rotulo}]`;

      if (contrato.toleraCorpoInvalido && TRANSVERSAIS.has(caso.rotulo)) {
        assert(contrato.sucesso.includes(r.status), `${rotulo}: ${r.status} ${r.texto}`);
        continue;
      }

      assertEquals(r.status, 422, `${rotulo}: ${r.texto.slice(0, 300)}`);
      assertExists(r.headers.get('access-control-allow-origin'), `${rotulo}: sem CORS`);
      assertEquals(r.corpo?.code, 'VALIDATION_ERROR', rotulo);
      const caminhos = ((r.corpo?.fields ?? []) as Array<{ path: string }>).map((f) => f.path);
      assert(caminhos.length > 0, `${rotulo}: fields vazio`);
      if (caso.campo) {
        assert(
          caminhos.some((p) => p === caso.campo || p.startsWith(`${caso.campo}.`)),
          `${rotulo}: fields não aponta "${caso.campo}" (veio ${JSON.stringify(caminhos)})`
        );
      }
      await assertSnapshot(t, { caso: caso.rotulo, status: r.status, corpo: r.corpo });
    }
  });
}
