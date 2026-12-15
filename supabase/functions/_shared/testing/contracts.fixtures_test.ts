/**
 * E-164: fixtures válidas por função (`<fn>/__contracts__/valid/*.json`).
 *
 * Toda função com contrato no registry precisa de ao menos uma fixture, e
 * cada fixture tem de passar pelo `RequestSchema` E pelo handler real (status
 * de sucesso, sem `duplicated`). Webhooks precisam de uma fixture por evento
 * que o handler trata — evento novo no código sem fixture reprova aqui.
 *
 * Dados anonimizados. Origem do formato: contrato atual de cada função e o
 * envelope do provedor (Asaas `{id,event,payment|transfer}`; Bling
 * `{eventId,date,version,companyId,event,module,data}`; Bitrix24
 * `{event,data.FIELDS,ts,auth}`).
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { invoke } from './contract-harness.ts';
import { pastaFixtures, REGISTRY } from './contracts.registry.ts';

/** Evento (ou módulo/evento) que precisa de fixture, extraído do handler. */
const EVENTOS_OBRIGATORIOS: Record<string, (f: Record<string, unknown>) => string> = {
  'asaas-webhook': (f) => String(f.event),
  'bling-webhook': (f) => `${f.module}/${f.event}`,
  'whatsapp-webhook': (f) => String(f.event),
  'n8n-callback': (f) => String(f.action),
  'conciliacao-proxy': (f) => String(f.action),
};

const ESPERADOS: Record<string, string[]> = {
  // asaas-webhook/index.ts: statusMap (cobrança) + map (transferência)
  'asaas-webhook': [
    'PAYMENT_RECEIVED',
    'PAYMENT_CONFIRMED',
    'PAYMENT_OVERDUE',
    'PAYMENT_DELETED',
    'PAYMENT_REFUNDED',
    'PAYMENT_CHARGEBACK_REQUESTED',
    'TRANSFER_DONE',
    'TRANSFER_CANCELLED',
    'TRANSFER_FAILED',
  ],
  // bling-webhook/index.ts: switch(module) + eventos de cada processXxxEvent
  'bling-webhook': [
    'Pedido de Venda/situacao:alterada',
    'NF-e/autorizacao_sefaz',
    'Nota Fiscal/emissao',
    'Contas a Receber/baixa',
    'Contas a Pagar/baixa',
    'Contatos/incluir',
    'Contatos/alterar',
    'Contatos/excluir',
    'Produtos/incluir',
    'Produtos/alterar',
    'Produtos/excluir',
    'Estoques/saldo_abaixo_minimo',
  ],
  'whatsapp-webhook': ['message', 'status'],
  'n8n-callback': ['create_task', 'create_alert', 'log'],
  'conciliacao-proxy': ['confirmar', 'desfazer'],
};

async function fixturesDe(nome: string): Promise<Array<[string, Record<string, unknown>]>> {
  const pasta = pastaFixtures(nome);
  const lista: Array<[string, Record<string, unknown>]> = [];
  try {
    for await (const e of Deno.readDir(pasta)) {
      if (!e.isFile || !e.name.endsWith('.json')) continue;
      lista.push([e.name, JSON.parse(await Deno.readTextFile(new URL(e.name, pasta)))]);
    }
  } catch (erro) {
    if (!(erro instanceof Deno.errors.NotFound)) throw erro;
  }
  return lista.sort(([a], [b]) => a.localeCompare(b));
}

const comContrato = REGISTRY.filter((e) => e.contrato);

Deno.test('E-164: toda função com contrato tem fixture válida', async () => {
  const sem: string[] = [];
  for (const e of comContrato) if ((await fixturesDe(e.name)).length === 0) sem.push(e.name);
  assertEquals(sem, [], `crie <fn>/__contracts__/valid/*.json: ${sem.join(', ')}`);
});

Deno.test('E-164: webhooks têm uma fixture por evento tratado', async () => {
  for (const [nome, esperado] of Object.entries(ESPERADOS)) {
    const extrair = EVENTOS_OBRIGATORIOS[nome];
    const cobertos = new Set((await fixturesDe(nome)).map(([, f]) => extrair(f)));
    const faltando = esperado.filter((ev) => !cobertos.has(ev));
    assertEquals(faltando, [], `${nome} sem fixture para: ${faltando.join(', ')}`);
  }
});

for (const entrada of comContrato) {
  Deno.test(`E-164: fixtures de ${entrada.name} passam no schema e no handler real`, async () => {
    const schema = await entrada.contrato!.schema();
    const fixtures = await fixturesDe(entrada.name);
    for (const [arquivo, corpo] of fixtures) {
      const parse = schema.safeParse(corpo);
      assert(
        parse.success,
        `${arquivo}: schema rejeitou — ${parse.success ? '' : JSON.stringify(parse.error.issues)}`
      );

      const { handler, autenticar, path } = await entrada.contrato!.montar();
      const bruto = JSON.stringify(corpo);
      const r = await invoke(handler, {
        path,
        rawBody: bruto,
        headers: { 'content-type': 'application/json', ...(await autenticar(bruto)) },
      });
      assert(
        entrada.contrato!.sucesso.includes(r.status),
        `${entrada.name}/${arquivo}: status ${r.status} — ${r.texto.slice(0, 300)}`
      );
      assert(!r.corpo?.duplicated, `${arquivo}: tratado como duplicado na primeira entrega`);
      assert(r.corpo?.success !== false && r.corpo?.ok !== false, `${arquivo}: ${r.texto}`);
    }
  });
}
