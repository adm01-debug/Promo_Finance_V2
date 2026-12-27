/**
 * Descontinuação v1 → v2 dos webhooks `n8n-callback`, `receber-venda-aprovada`
 * e `credito-solicitacao`: quem não declara versão segue na v1 com aviso, a v2
 * recusa o que a v1 tolerava e a v1 só some (410) quando houver data de fim.
 *
 * O efeito no banco (v1 = v2) é coberto pelo `compat_test.ts` de cada função.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  contratoN8n,
  RequestSchema as N8nV1,
  RequestSchemaV2 as N8nV2,
} from '../n8n-callback/schema.ts';
import {
  contratoSolicitacao,
  CreditoSolicitacaoSchema,
  CreditoSolicitacaoV2Schema,
  upgradeSolicitacaoV1,
} from './credito/schemas.ts';
import {
  contratoVenda,
  upgradeVendaV1,
  VendaAprovadaSchema,
  VendaAprovadaV2Schema,
} from './venda/schemas.ts';
import { defineContract, DEPRECACAO_V1_CALLBACKS } from './versioned-contract.ts';
import type { ZodTypeAny } from './zod.ts';

const HASH = 'a'.repeat(64);

interface Caso {
  /** Aceito na v1 e recusado na v2, no campo `campo`. */
  soV1: unknown;
  v2: unknown;
  campo: string;
  // deno-lint-ignore no-explicit-any
  contrato: any;
  schemas: { v1: ZodTypeAny; v2: ZodTypeAny };
  // deno-lint-ignore no-explicit-any
  upgrade: (d: any) => unknown;
}

const credito = (valor: unknown) => ({
  event: 'credito.solicitado',
  correlation_key: 'c-1',
  payload: { pedido_id: 'p-1', valor_total: valor, cliente: { nome: 'Exemplo' } },
});

const CASOS: Record<string, Caso> = {
  'n8n-callback': {
    soV1: { action: 'log', payload: {} },
    v2: { action: 'log', payload: {}, event_id: 'e-1' },
    campo: 'event_id',
    contrato: contratoN8n(HASH),
    schemas: { v1: N8nV1, v2: N8nV2 },
    upgrade: (d) => ({ ...d, event_id: d.event_id ?? HASH }),
  },
  'receber-venda-aprovada': {
    soV1: {
      event: 'venda.aprovada',
      correlation_key: 'v-1',
      payload: { pedido_id: 'p-1', valor_total: 10 },
    },
    v2: {
      event: 'venda.aprovada',
      correlation_key: 'v-1',
      payload: { os_id: 'p-1', valor_total: 10 },
    },
    campo: 'payload.os_id',
    contrato: contratoVenda,
    schemas: { v1: VendaAprovadaSchema, v2: VendaAprovadaV2Schema },
    upgrade: upgradeVendaV1,
  },
  'credito-solicitacao': {
    soV1: credito('12500.50'),
    v2: credito(12500.5),
    campo: 'payload.valor_total',
    contrato: contratoSolicitacao,
    schemas: { v1: CreditoSolicitacaoSchema, v2: CreditoSolicitacaoV2Schema },
    upgrade: upgradeSolicitacaoV1,
  },
};

const req = (versao?: string) =>
  new Request('http://localhost/fn', {
    method: 'POST',
    headers: versao ? { 'x-contract-version': versao } : {},
  });

for (const [funcao, caso] of Object.entries(CASOS)) {
  Deno.test(`${funcao}: sem versão declarada vale a v1, com aviso de descontinuação`, () => {
    const r = caso.contrato.parse(req(), caso.soV1);
    assert(r.success);
    assertEquals([r.version, r.deprecated], ['v1', true]);
    assert(r.headers['Deprecation'] ?? r.headers['deprecation']);
    // O handler só enxerga a v2: o que saiu do upgrade tem de caber nela.
    assert(caso.schemas.v2.safeParse(r.data).success);
  });

  Deno.test(`${funcao}: a v2 recusa o que só a v1 tolerava, apontando o campo`, async () => {
    const r = caso.contrato.parse(req('v2'), caso.soV1);
    assert(!r.success);
    assertEquals(r.response.status, 422);
    const corpo = await r.response.json();
    assertEquals(corpo.code, 'VALIDATION_ERROR');
    assert(corpo.fields.some((f: { path: string }) => f.path === caso.campo));

    const ok = caso.contrato.parse(req('v2'), caso.v2);
    assert(ok.success);
    assertEquals(ok.deprecated, false);
  });

  Deno.test(`${funcao}: versão desconhecida é 422`, async () => {
    const r = caso.contrato.parse(req('v9'), caso.v2);
    assert(!r.success);
    assertEquals(r.response.status, 422);
    const corpo = await r.response.json();
    assertEquals(typeof corpo.message, 'string');
    assert(Array.isArray(corpo.fields));
  });

  Deno.test(`${funcao}: depois da data de fim a v1 é 410 e a v2 segue`, async () => {
    const comFim = defineContract({
      functionName: funcao,
      versions: caso.schemas,
      current: 'v2',
      upgrade: { v1: caso.upgrade },
      deprecatedSince: { v1: DEPRECACAO_V1_CALLBACKS },
      sunset: { v1: '2027-06-30T00:00:00Z' },
    });
    const antes = { now: () => Date.parse('2027-06-29T00:00:00Z') };
    const depois = { now: () => Date.parse('2027-07-01T00:00:00Z') };
    assert(comFim.parse(req(), caso.soV1, antes).success);
    const r = comFim.parse(req(), caso.soV1, depois);
    assert(!r.success);
    assertEquals(r.response.status, 410);
    assertEquals((await r.response.json()).code, 'CONTRACT_VERSION_SUNSET');
    assert(comFim.parse(req('v2'), caso.v2, depois).success);
  });
}
