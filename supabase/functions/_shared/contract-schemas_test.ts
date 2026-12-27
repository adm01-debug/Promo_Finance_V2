/**
 * E-175: golden JSON Schema dos contratos versionados.
 *
 * Cada versão (v1 e v2) de cada webhook vira JSON Schema e é comparada com o
 * snapshot commitado em `__contracts__/json-schema/`. Qualquer mudança falha;
 * a mensagem lista o que ficou MAIS RESTRITO (campo novo obrigatório, chave
 * extra proibida...), que é o que quebra cliente antigo sem aviso.
 *
 * Mudança intencional: regenerar com
 *   UPDATE_GOLDEN=1 deno test --no-config --allow-env --allow-read --allow-write \
 *     supabase/functions/_shared/contract-schemas_test.ts
 * e justificar na PR — em versão não-corrente (v1) só com aviso aos clientes.
 */
import { assertEquals, assertNotEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { ZodTypeAny } from './zod.ts';
import { z } from './zod.ts';
import {
  AsaasWebhookSchema,
  AsaasWebhookV2Schema,
  Bitrix24WebhookSchema,
  Bitrix24WebhookV2Schema,
  BlingWebhookSchema,
  BlingWebhookV2Schema,
  WhatsappWebhookSchema,
  WhatsappWebhookV2Schema,
} from './validation.ts';
import { CreditoSolicitacaoSchema, CreditoSolicitacaoV2Schema } from './credito/schemas.ts';
import { VendaAprovadaSchema, VendaAprovadaV2Schema } from './venda/schemas.ts';
import {
  RequestSchema as N8nCallbackSchema,
  RequestSchemaV2 as N8nCallbackV2Schema,
} from '../n8n-callback/schema.ts';
import { type JsonSchema, zodParaJsonSchema } from './zod-json-schema.ts';

const CONTRATOS: Record<string, ZodTypeAny> = {
  'asaas-webhook.v1': AsaasWebhookSchema,
  'asaas-webhook.v2': AsaasWebhookV2Schema,
  'bitrix24-webhook.v1': Bitrix24WebhookSchema,
  'bitrix24-webhook.v2': Bitrix24WebhookV2Schema,
  'bling-webhook.v1': BlingWebhookSchema,
  'bling-webhook.v2': BlingWebhookV2Schema,
  'credito-solicitacao.v1': CreditoSolicitacaoSchema,
  'credito-solicitacao.v2': CreditoSolicitacaoV2Schema,
  'n8n-callback.v1': N8nCallbackSchema,
  'n8n-callback.v2': N8nCallbackV2Schema,
  'receber-venda-aprovada.v1': VendaAprovadaSchema,
  'receber-venda-aprovada.v2': VendaAprovadaV2Schema,
  'whatsapp-webhook.v1': WhatsappWebhookSchema,
  'whatsapp-webhook.v2': WhatsappWebhookV2Schema,
};

const DIR = new URL('./__contracts__/json-schema/', import.meta.url);

/** O que `depois` recusa e `antes` aceitava (lista vazia = não restringiu). */
export function restricoesNovas(antes: JsonSchema, depois: JsonSchema, caminho = '$'): string[] {
  const achados: string[] = [];
  const reqAntes = new Set((antes.required as string[] | undefined) ?? []);
  for (const campo of (depois.required as string[] | undefined) ?? []) {
    if (!reqAntes.has(campo)) achados.push(`${caminho}.${campo} passou a ser obrigatório`);
  }
  if (antes.additionalProperties !== false && depois.additionalProperties === false) {
    achados.push(`${caminho} passou a recusar chaves extras`);
  }
  for (const k of ['minLength', 'minimum'] as const) {
    const anterior = typeof antes[k] === 'number' ? (antes[k] as number) : -Infinity;
    if (typeof depois[k] === 'number' && anterior < (depois[k] as number)) {
      achados.push(`${caminho} ${k} subiu para ${depois[k]}`);
    }
  }
  if (antes.type !== undefined && JSON.stringify(antes.type) !== JSON.stringify(depois.type)) {
    achados.push(`${caminho} mudou de tipo (${antes.type} -> ${depois.type})`);
  }
  const propsAntes = (antes.properties as Record<string, JsonSchema> | undefined) ?? {};
  const propsDepois = (depois.properties as Record<string, JsonSchema> | undefined) ?? {};
  for (const [nome, sub] of Object.entries(propsDepois)) {
    if (propsAntes[nome])
      achados.push(...restricoesNovas(propsAntes[nome], sub, `${caminho}.${nome}`));
  }
  if (depois.additionalProperties === false) {
    for (const nome of Object.keys(propsAntes)) {
      if (!(nome in propsDepois)) achados.push(`${caminho}.${nome} deixou de ser aceito`);
    }
  }
  return achados;
}

Deno.test('E-175: JSON Schema de cada versão de contrato bate com o golden', async () => {
  const atualizar = Deno.env.get('UPDATE_GOLDEN') === '1';
  for (const [nome, schema] of Object.entries(CONTRATOS)) {
    const atual = zodParaJsonSchema(schema);
    const arquivo = new URL(`${nome}.json`, DIR);
    if (atualizar) {
      await Deno.writeTextFile(arquivo, JSON.stringify(atual, null, 2) + '\n');
      continue;
    }
    const golden = JSON.parse(await Deno.readTextFile(arquivo)) as JsonSchema;
    const restricoes = restricoesNovas(golden, atual);
    assertEquals(
      atual,
      golden,
      `${nome}: schema mudou sem atualizar o golden.` +
        (restricoes.length
          ? ` Ficou mais restrito (quebra cliente antigo): ${restricoes.join('; ')}.`
          : '') +
        ' Se for intencional, regenere com UPDATE_GOLDEN=1 e justifique na PR.'
    );
  }
});

Deno.test('E-175: todo golden commitado corresponde a um contrato vigente', async () => {
  const arquivos: string[] = [];
  for await (const e of Deno.readDir(DIR)) if (e.name.endsWith('.json')) arquivos.push(e.name);
  assertEquals(
    arquivos.sort(),
    Object.keys(CONTRATOS)
      .map((n) => `${n}.json`)
      .sort()
  );
});

Deno.test('E-175: tornar obrigatório um campo opcional da v1 é detectado', async () => {
  const golden = JSON.parse(
    await Deno.readTextFile(new URL('asaas-webhook.v1.json', DIR))
  ) as JsonSchema;
  const restrita = zodParaJsonSchema(AsaasWebhookSchema.extend({ id: z.string() }));
  assertNotEquals(restrita, golden);
  assertEquals(restricoesNovas(golden, restrita), ['$.id passou a ser obrigatório']);

  const fechada = zodParaJsonSchema(AsaasWebhookSchema.strict());
  assertEquals(restricoesNovas(golden, fechada), ['$ passou a recusar chaves extras']);

  // Afrouxar não é restrição (mas ainda exige atualizar o golden).
  assertEquals(restricoesNovas(golden, zodParaJsonSchema(AsaasWebhookSchema.partial())), []);
});
