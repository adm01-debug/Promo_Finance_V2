/**
 * Matriz de contrato de TODAS as Edge Functions que recebem corpo.
 *
 * Para cada `<fn>/schema.ts`, um payload válido é gerado do próprio schema e
 * cada campo é quebrado de três formas — ausente, tipo errado e vazio. Toda
 * falha tem de sair no mesmo 422 `{ code, message, fields[] }`, com CORS e
 * apontando o campo, tanto por `validatePayload` quanto por `validateContract`.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { validateContract } from './contract-validator.ts';
import { REGISTRY } from './testing/contracts.registry.ts';
import { type Dicas, payloadValido, variantes } from './testing/payload-valido.ts';
import { validatePayload } from './validation.ts';
import { z, type ZodTypeAny } from './zod.ts';

const RAIZ = new URL('../', import.meta.url);

/** Só o que o gerador não tem como deduzir do schema. */
const DICAS: Record<string, Dicas> = {
  'aceitar-convite': { token: 'a'.repeat(64) },
  'api-keys-manage': { expires_at: '2099-01-01T00:00:00Z' },
  'n8n-callback': { 'payload.deal_id': 1, payload: { deal_id: 1 } },
  'upload-anexo': { arquivo: new File(['x'], 'a.pdf', { type: 'application/pdf' }) },
};

/** Recebem corpo sem `schema.ts` próprio, com o motivo. */
const SEM_SCHEMA_PROPRIO: Record<string, string> = {
  // RB-009: cópias do promo-tarefas (DEC-01); validam com o schema do kit.
  'eventos-despachante': 'kit promo-tarefas',
  'eventos-inbox': 'kit promo-tarefas',
  'tarefas-api': 'kit promo-tarefas',
  'tarefas-inbox': 'kit promo-tarefas',
  'gerar-alertas-dispatcher': 'repassa o corpo; quem valida é a função de destino',
};

/**
 * Texto obrigatório que hoje aceita `""`. Apertar aqui recusaria chamador que
 * já funciona, então a lista só encolhe — e campo novo não entra.
 */
const ACEITA_VAZIO: readonly string[] = [
  'analise-fluxo-ia:cenario',
  'analyze-document:fileContent',
  'analyze-document:fileName',
  'analyze-document:fileType',
  'asaas-proxy:action',
  'asaas-webhook:event',
  'asaas-webhook:payment.id',
  'asaas-webhook:transfer.id',
  'bitrix24-webhook:event',
  'bling-proxy:action',
  'categorizar-despesa:despesas.0.descricao',
  'conciliacao-ia:lancamentos.0.dataVencimento',
  'conciliacao-ia:lancamentos.0.entidade',
  'conciliacao-ia:lancamentos.0.id',
  'conciliacao-ia:transacoes.0.data',
  'conciliacao-ia:transacoes.0.descricao',
  'conciliacao-ia:transacoes.0.id',
  'copilot-tributario:messages.0.content',
  'enviar-alerta-email:dados.mensagem',
  'enviar-alerta-email:dados.titulo',
  'expert-agent:messages.0.content',
  'expert-agent:messages.0.role',
  'mcp-query:admin.path',
  'notify-performance-alert:alert.severity',
  'notify-performance-alert:severity',
  'notify-saved-filter:body',
  'send-device-alert:browser',
  'send-device-alert:deviceType',
  'send-device-alert:os',
  'send-device-alert:timestamp',
  'whatsapp-webhook:event',
  'whatsapp-webhook:from',
];

interface Campo {
  caminho: string[];
  schema: ZodTypeAny;
  obrigatorio: boolean;
}

/** Tira os invólucros que não mudam o formato aceito do valor. */
function miolo(schema: ZodTypeAny): ZodTypeAny {
  if (schema instanceof z.ZodEffects) return miolo(schema.innerType());
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return miolo(schema.unwrap());
  }
  if (schema instanceof z.ZodDefault) return miolo(schema.removeDefault());
  return schema;
}

function campos(schema: ZodTypeAny, base: string[] = []): Campo[] {
  const s = miolo(schema);
  if (s instanceof z.ZodArray) return campos(s.element, [...base, '0']);
  if (!(s instanceof z.ZodObject)) return [];
  return Object.entries(s.shape as Record<string, ZodTypeAny>).flatMap(([nome, campo]) => {
    const caminho = [...base, nome];
    return [
      { caminho, schema: campo, obrigatorio: !campo.isOptional() },
      ...campos(campo, caminho),
    ];
  });
}

/** Cópia do payload com o campo removido (`undefined`) ou trocado. */
function trocar(alvo: unknown, [chave, ...resto]: string[], valor: unknown): unknown {
  const copia = (Array.isArray(alvo) ? [...alvo] : { ...(alvo as object) }) as Record<
    string,
    unknown
  >;
  if (resto.length > 0) copia[chave] = trocar(copia[chave], resto, valor);
  else if (valor === undefined) delete copia[chave];
  else copia[chave] = valor;
  return copia;
}

/** Valor que o tipo não aceita; `undefined` quando o campo aceita qualquer coisa. */
function tipoErrado(schema: ZodTypeAny): unknown {
  const s = miolo(schema);
  if (s instanceof z.ZodUnknown || s instanceof z.ZodAny || s instanceof z.ZodCatch) {
    return undefined;
  }
  if (s instanceof z.ZodObject || s instanceof z.ZodRecord || s instanceof z.ZodArray) return 7;
  return { tipo: 'errado' };
}

async function exigir422(
  funcao: string,
  schema: ZodTypeAny,
  payload: unknown,
  caso: string,
  caminho?: string[]
): Promise<void> {
  const viaPayload = validatePayload(schema, payload, funcao);
  const viaContract = await validateContract(schema, payload);
  assert(!viaPayload.success && !viaContract.success, `${funcao}: aceitou ${caso}`);

  const respostas = [viaPayload.response, viaContract.response];
  const corpos = [];
  for (const res of respostas) {
    assertEquals(res.status, 422, `${funcao}: ${caso}`);
    assert(res.headers.get('access-control-allow-origin'), `${funcao}: ${caso} sem CORS`);
    corpos.push(await res.json());
  }
  assertEquals(corpos[0], corpos[1], `${funcao}: ${caso} com dois formatos de erro`);

  const { code, message, fields } = corpos[0];
  assertEquals(code, 'VALIDATION_ERROR');
  assert(typeof message === 'string' && message.length > 0);
  assert(!/\w\?\w/.test(message), `${funcao}: acento corrompido em "${message}"`);
  assert(Array.isArray(fields) && fields.length > 0, `${funcao}: ${caso} sem fields`);
  for (const f of fields) {
    assertEquals(Object.keys(f).sort(), ['code', 'message', 'path'], `${funcao}: ${caso}`);
  }
  if (!caminho) return;
  // União reporta o erro no próprio nó, acima do campo quebrado; na raiz, `$`.
  const uniaoNaRaiz = miolo(schema) instanceof z.ZodUnion;
  const alvo = caminho.join('.');
  assert(
    fields.some(
      ({ path }: { path: string }) =>
        path === alvo || alvo.startsWith(`${path}.`) || (uniaoNaRaiz && path === '$')
    ),
    `${funcao}: ${caso} não apontou o campo (${JSON.stringify(fields)})`
  );
}

async function comSchema(): Promise<string[]> {
  const nomes: string[] = [];
  for (const { name } of REGISTRY) {
    try {
      await Deno.stat(new URL(`${name}/schema.ts`, RAIZ));
      nomes.push(name);
    } catch {
      // conferido em "toda função com corpo tem schema.ts"
    }
  }
  return nomes.sort();
}

const carregar = async (nome: string): Promise<ZodTypeAny> =>
  (await import(new URL(`${nome}/schema.ts`, RAIZ).href)).RequestSchema;

Deno.test('toda função com corpo tem schema.ts, e o index.ts usa esse schema', async () => {
  const existentes = new Set(await comSchema());
  const comCorpo = REGISTRY.filter((e) => e.kind !== 'none').map((e) => e.name);
  const faltando = comCorpo.filter((n) => !existentes.has(n) && !(n in SEM_SCHEMA_PROPRIO));
  assertEquals(faltando, [], `sem schema.ts: ${faltando.join(', ')}`);
  const sobrando = Object.keys(SEM_SCHEMA_PROPRIO).filter((n) => existentes.has(n));
  assertEquals(sobrando, [], `já têm schema.ts, tire da lista: ${sobrando.join(', ')}`);

  const ignorados: string[] = [];
  for (const nome of existentes) {
    // Disparo de cron com corpo vazio: o schema só documenta que nada é lido.
    if (nome === 'sincronizar-espelho-fontes') continue;
    const index = await Deno.readTextFile(new URL(`${nome}/index.ts`, RAIZ));
    const schema = await Deno.readTextFile(new URL(`${nome}/schema.ts`, RAIZ));
    // Schema compartilhado: o index importa o original ou o contrato versionado.
    const reexport = schema.match(/(\w+) as RequestSchema[,\s}][^;]*from '\.\.\/([^']+)'/);
    const usa =
      /from '\.\/schema\.ts'/.test(index) ||
      (reexport !== null && (index.includes(reexport[1]) || index.includes(reexport[2])));
    if (!usa) ignorados.push(nome);
  }
  assertEquals(ignorados, [], `schema.ts que o index.ts não usa: ${ignorados.join(', ')}`);
});

Deno.test('contrato exaustivo: payload válido é aceito em toda função', async () => {
  for (const nome of await comSchema()) {
    const schema = await carregar(nome);
    for (const variante of variantes(schema)) {
      const r = schema.safeParse(payloadValido(variante, DICAS[nome]));
      if (!r.success) throw new Error(`${nome}: ${JSON.stringify(r.error.issues)}`);
    }
  }
});

Deno.test('contrato exaustivo: campo ausente, tipo errado e vazio dão o mesmo 422', async () => {
  const aceitamVazio: string[] = [];
  const total = { ausente: 0, tipo: 0, vazio: 0 };

  for (const nome of await comSchema()) {
    const schema = await carregar(nome);
    for (const variante of variantes(schema)) {
      const valido = payloadValido(variante, DICAS[nome]);
      for (const { caminho, schema: campo, obrigatorio } of campos(variante)) {
        const rotulo = caminho.join('.');
        if (obrigatorio) {
          total.ausente++;
          const sem = trocar(valido, caminho, undefined);
          await exigir422(nome, schema, sem, `${rotulo} ausente`, caminho);
        }
        const errado = tipoErrado(campo);
        if (errado !== undefined) {
          total.tipo++;
          const com = trocar(valido, caminho, errado);
          await exigir422(nome, schema, com, `${rotulo} de tipo errado`, caminho);
        }
        if (obrigatorio && miolo(campo) instanceof z.ZodString) {
          const vazio = trocar(valido, caminho, '');
          if (schema.safeParse(vazio).success) {
            aceitamVazio.push(`${nome}:${rotulo}`);
          } else {
            total.vazio++;
            await exigir422(nome, schema, vazio, `${rotulo} vazio`, caminho);
          }
        }
      }
    }
  }

  assertEquals([...new Set(aceitamVazio)].sort(), [...ACEITA_VAZIO].sort());
  // Piso: um gerador quebrado que não percorre nada não pode passar verde.
  assert(total.ausente >= 100 && total.tipo >= 200 && total.vazio >= 50, JSON.stringify(total));
});

Deno.test('zod vem só de _shared/zod.ts, e req.json() nunca fica sem tratamento', async () => {
  const importam: string[] = [];
  const semTratamento: string[] = [];
  for (const { name } of REGISTRY) {
    for await (const e of Deno.readDir(new URL(`${name}/`, RAIZ))) {
      if (!e.isFile || !e.name.endsWith('.ts') || /[._]test\.ts$/.test(e.name)) continue;
      const fonte = await Deno.readTextFile(new URL(`${name}/${e.name}`, RAIZ));
      if (/from ['"][^'"]*(npm:zod|\/x\/zod)/.test(fonte)) importam.push(`${name}/${e.name}`);
      // Só o formato que já virou 500 em produção: `x = await req.json();` solto,
      // sem `.catch` e sem um `try` dedicado imediatamente antes.
      for (const m of fonte.matchAll(/await req\.json\(\)(?!\s*\.catch)/g)) {
        const antes = fonte.slice(Math.max(0, m.index - 60), m.index);
        if (!/try \{[^;}]*$/.test(antes)) {
          semTratamento.push(`${name}/${e.name}`);
        }
      }
    }
  }
  assertEquals(importam, []);
  assertEquals(semTratamento, []);
});
