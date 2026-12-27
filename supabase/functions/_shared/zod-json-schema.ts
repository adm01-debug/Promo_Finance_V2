/**
 * E-175: Zod → JSON Schema (draft 2020-12) para o golden dos contratos.
 *
 * O Zod fixado aqui (3.22, ver zod.ts) não tem `z.toJSONSchema` (só no zod 4)
 * e o projeto não aceita dependência nova só para isso. Cobre os tipos que os
 * schemas de contrato usam; tipo não coberto lança — melhor quebrar o teste
 * do que gerar um golden que não representa o schema.
 */
import { z, type ZodTypeAny } from './zod.ts';

export type JsonSchema = Record<string, unknown>;

function checks(schema: ZodTypeAny): Array<{ kind: string; value?: unknown; regex?: RegExp }> {
  return (
    (schema._def as { checks?: Array<{ kind: string; value?: unknown; regex?: RegExp }> }).checks ??
    []
  );
}

export function zodParaJsonSchema(schema: ZodTypeAny): JsonSchema {
  if (schema instanceof z.ZodOptional) return zodParaJsonSchema(schema.unwrap());
  if (schema instanceof z.ZodDefault) {
    return { ...zodParaJsonSchema(schema._def.innerType), default: schema._def.defaultValue() };
  }
  if (schema instanceof z.ZodNullable) {
    return { anyOf: [zodParaJsonSchema(schema.unwrap()), { type: 'null' }] };
  }
  if (schema instanceof z.ZodEffects) return zodParaJsonSchema(schema.innerType());

  if (schema instanceof z.ZodObject) {
    const shape = schema.shape as Record<string, ZodTypeAny>;
    const properties: Record<string, JsonSchema> = {};
    const required: string[] = [];
    for (const [chave, campo] of Object.entries(shape)) {
      properties[chave] = zodParaJsonSchema(campo);
      if (!campo.isOptional()) required.push(chave);
    }
    const unknownKeys = (schema._def as { unknownKeys: string }).unknownKeys;
    return {
      type: 'object',
      properties,
      required,
      additionalProperties: unknownKeys !== 'strict',
    };
  }
  if (schema instanceof z.ZodString) {
    const out: JsonSchema = { type: 'string' };
    for (const c of checks(schema)) {
      if (c.kind === 'min') out.minLength = c.value;
      else if (c.kind === 'max') out.maxLength = c.value;
      else if (c.kind === 'length') out.minLength = out.maxLength = c.value;
      else if (c.kind === 'datetime') out.format = 'date-time';
      else if (c.kind === 'email') out.format = 'email';
      else if (c.kind === 'uuid') out.format = 'uuid';
      else if (c.kind === 'url') out.format = 'uri';
      else if (c.kind === 'trim') out['x-trim'] = true;
      else if (c.kind === 'regex') out.pattern = c.regex?.source;
      else throw new Error(`zodParaJsonSchema: check de string não coberto: ${c.kind}`);
    }
    return out;
  }
  if (schema instanceof z.ZodNumber) {
    const out: JsonSchema = { type: 'number' };
    for (const c of checks(schema)) {
      if (c.kind === 'int') out.type = 'integer';
      else if (c.kind === 'min') out.minimum = c.value;
      else if (c.kind === 'max') out.maximum = c.value;
      else throw new Error(`zodParaJsonSchema: check de número não coberto: ${c.kind}`);
    }
    return out;
  }
  if (schema instanceof z.ZodBoolean) return { type: 'boolean' };
  if (schema instanceof z.ZodLiteral) return { const: schema.value };
  if (schema instanceof z.ZodEnum) return { type: 'string', enum: [...schema.options] };
  if (schema instanceof z.ZodArray)
    return { type: 'array', items: zodParaJsonSchema(schema.element) };
  if (schema instanceof z.ZodRecord) {
    return { type: 'object', additionalProperties: zodParaJsonSchema(schema.valueSchema) };
  }
  if (schema instanceof z.ZodUnion) {
    return { anyOf: (schema.options as ZodTypeAny[]).map(zodParaJsonSchema) };
  }
  if (schema instanceof z.ZodAny || schema instanceof z.ZodUnknown) return {};
  throw new Error(`zodParaJsonSchema: tipo Zod não coberto: ${schema._def.typeName}`);
}
