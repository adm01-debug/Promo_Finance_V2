/**
 * E-162: contrato por função em `<fn>/schema.ts`, exportando `RequestSchema`.
 *
 * 1. Catraca: `z.object` inline em `index.ts` só pode sair. `PENDENTES` é a
 *    dívida conhecida; função nova com schema inline reprova, e função que
 *    migrou para `schema.ts` e continua na lista também reprova.
 * 2. Fuzz: todo `schema.ts` do disco é carregado e bombardeado pelo
 *    `_shared/fuzzer.ts` — `safeParse` nunca pode lançar, e lixo óbvio
 *    (`null`, string solta, array de 100 itens) nunca pode passar.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { Fuzzer } from './fuzzer.ts';
import type { ZodTypeAny } from './zod.ts';

const PENDENTES_Z_OBJECT_INLINE: readonly string[] = [
  'aceitar-convite',
  'analise-fluxo-ia',
  'api-keys-manage',
  'comparar-benchmark-setorial',
  'conciliacao-ia',
  'consulta-tributaria',
  'convidar-contador',
  'copilot-global',
  'copilot-tributario',
  'decidir-regime',
  'detectar-anomalias-financeiras',
  'digest-silenciamentos-erro',
  'enviar-bitrix24-tributario',
  'enviar-convite-organizacao',
  'enviar-digest-conformidade',
  'executar-fechamento-tributario',
  'executar-regua-cobranca',
  'exportar-sped-contribuicoes',
  'gerar-acoes-recomendadas',
  'gerar-alertas',
  'gerar-dre-tributaria',
  'gerar-heatmap-tributario',
  'gerar-pacote-evidencias',
  'gerar-pdf-tributario',
  'gerar-relatorio-anual',
  'gerar-resumo-executivo-semanal',
  'gerar-snapshots-conformidade',
  'gerar-sped-ecd',
  'gerar-sped-ecf',
  'guardar-xml-nfe-autorizada',
  'insights-relatorio',
  'log-sped-bitrix24',
  'mcp-query',
  'monitorar-erros-frontend',
  'n8n-dispatch',
  'nfe-upload-certificado',
  'notify-saved-filter',
  'open-finance',
  'overlay-rejeicoes-auditoria',
  'prever-carga-tributaria',
  'processar-nf-ocr',
  'processar-solicitacao-lgpd',
  'projecao-reforma',
  'relatorio-diario-anomalias',
  'reprocessar-creditos-ibscbs',
  'sefaz-dfe-puxar',
  'sefaz-manifestar',
  'send-device-alert',
  'send-push-notification',
  'sincronizar-anomalia-bitrix24',
  'sso-generate-metadata',
  'sso-initiate',
  'sso-test-login',
  'sso-validate-config',
  'sync-aliquota-referencia',
  'sync-catalogo-cclasstrib',
  'sync-catalogo-ncm-nbs',
  'sync-fundamentacao-legal',
  'sync-profile-to-bitrix',
  'validate-ip-geo',
  'verificar-conformidade-fiscal',
  'webhook-replay',
  'webhook-simulator',
  'whatsapp-ai-analyzer',
];

const RAIZ = new URL('../', import.meta.url);

async function pastasDeFuncao(): Promise<string[]> {
  const nomes: string[] = [];
  for await (const e of Deno.readDir(RAIZ)) {
    if (e.isDirectory && !e.name.startsWith('_')) nomes.push(e.name);
  }
  return nomes.sort();
}

async function ler(caminho: string): Promise<string | null> {
  try {
    return await Deno.readTextFile(new URL(caminho, RAIZ));
  } catch {
    return null;
  }
}

Deno.test('E-162: z.object inline em index.ts só diminui', async () => {
  const comInline: string[] = [];
  for (const nome of await pastasDeFuncao()) {
    const fonte = await ler(`${nome}/index.ts`);
    // `\s*` pega o `z` / `.object(` em linhas separadas que o prettier gera.
    if (fonte && /\bz\s*\.\s*object\s*\(/.test(fonte)) comInline.push(nome);
  }
  const pendentes = new Set(PENDENTES_Z_OBJECT_INLINE);
  const novos = comInline.filter((n) => !pendentes.has(n));
  const migrados = PENDENTES_Z_OBJECT_INLINE.filter((n) => !comInline.includes(n));
  assertEquals(novos, [], `mova o schema para <fn>/schema.ts: ${novos.join(', ')}`);
  assertEquals(migrados, [], `já sem schema inline, tire de PENDENTES: ${migrados.join(', ')}`);
});

const LIXO: unknown[] = [null, 'not-even-an-object', Array(100).fill('garbage'), 42, true];

Deno.test('E-162: fuzz cobre o RequestSchema de todo <fn>/schema.ts', async () => {
  let cobertos = 0;
  for (const nome of await pastasDeFuncao()) {
    if ((await ler(`${nome}/schema.ts`)) === null) continue;
    const mod = (await import(new URL(`${nome}/schema.ts`, RAIZ).href)) as {
      RequestSchema?: ZodTypeAny;
    };
    const schema = mod.RequestSchema;
    assert(schema && typeof schema.safeParse === 'function', `${nome}/schema.ts sem RequestSchema`);

    for (const payload of [...Fuzzer.generateGeneralInvalidPayloads(), ...LIXO]) {
      // safeParse nunca lança: um throw aqui vira 500 em produção.
      schema.safeParse(payload);
    }
    for (const payload of LIXO) {
      assertEquals(
        schema.safeParse(payload).success,
        false,
        `${nome}: aceitou ${JSON.stringify(payload)?.slice(0, 40)}`
      );
    }
    const forma = (schema as { shape?: unknown }).shape;
    if (forma && typeof forma === 'object') {
      for (const payload of Fuzzer.generateSchemaSpecificInvalidPayloads(
        schema as Parameters<typeof Fuzzer.generateSchemaSpecificInvalidPayloads>[0]
      )) {
        schema.safeParse(payload);
      }
    }
    cobertos++;
  }
  assert(cobertos >= 15, `esperava 15+ schema.ts, achei ${cobertos}`);
});
