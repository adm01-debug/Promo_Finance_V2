/**
 * Gera um payload válido a partir do próprio schema Zod (só testes).
 *
 * Serve para o teste de contrato percorrer TODA função sem fixture escrita à
 * mão. Regra entre campos (`superRefine`) e formato que o gerador não conhece
 * entram por `dicas`, com o caminho do campo (`payload.deal_id`).
 */
import { z, type ZodTypeAny } from '../zod.ts';

export type Dicas = Readonly<Record<string, unknown>>;

const UUID = '11111111-1111-4111-8111-111111111111';
/** Texto que satisfaz os formatos em regex usados no repositório. */
const CANDIDATOS_REGEX = [
  '2026-01',
  '2026-01-15',
  '2026-01-15T10:00:00Z',
  UUID,
  '11222333000181',
  '01001000',
  'SP',
  'abc123',
  '10.50',
  'a'.repeat(44),
  '1'.repeat(44),
  'A'.repeat(64),
];

function texto(schema: z.ZodString): string {
  let base = 'texto de teste';
  const regexes: RegExp[] = [];
  let min = 0;
  let max = Infinity;
  for (const c of schema._def.checks) {
    if (c.kind === 'uuid') base = UUID;
    else if (c.kind === 'url') base = 'https://exemplo.com/x';
    else if (c.kind === 'email') base = 'pessoa@exemplo.com';
    else if (c.kind === 'datetime') base = '2026-01-15T10:00:00Z';
    else if (c.kind === 'regex') regexes.push(c.regex);
    else if (c.kind === 'min') min = c.value;
    else if (c.kind === 'max') max = c.value;
    else if (c.kind === 'length') min = max = c.value;
  }
  if (regexes.length > 0) {
    base = CANDIDATOS_REGEX.find((v) => regexes.every((r) => r.test(v))) ?? base;
  }
  if (base.length < min) base = base.padEnd(min, 'x');
  return base.length > max ? base.slice(0, max) : base;
}

function numero(schema: z.ZodNumber): number {
  const min = schema.minValue ?? 1;
  const base = Math.max(min, 1);
  const max = schema.maxValue;
  return max !== null && base > max ? max : Math.ceil(base);
}

/** Payload válido para `schema`; campo opcional entra preenchido. */
export function payloadValido(schema: ZodTypeAny, dicas: Dicas = {}, caminho = ''): unknown {
  if (caminho in dicas) return dicas[caminho];
  const sub = (s: ZodTypeAny, chave: string) =>
    payloadValido(s, dicas, caminho ? `${caminho}.${chave}` : chave);

  if (schema instanceof z.ZodEffects) return payloadValido(schema.innerType(), dicas, caminho);
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return payloadValido(schema.unwrap(), dicas, caminho);
  }
  if (schema instanceof z.ZodCatch) {
    return payloadValido(schema.removeCatch(), dicas, caminho);
  }
  if (schema instanceof z.ZodDefault) {
    return payloadValido(schema.removeDefault(), dicas, caminho);
  }
  if (schema instanceof z.ZodObject) {
    const saida: Record<string, unknown> = {};
    for (const [k, s] of Object.entries(schema.shape as Record<string, ZodTypeAny>)) {
      const valor = sub(s, k);
      if (valor !== undefined) saida[k] = valor;
    }
    return saida;
  }
  if (schema instanceof z.ZodString) return texto(schema);
  if (schema instanceof z.ZodNumber) return numero(schema);
  if (schema instanceof z.ZodBoolean) return true;
  if (schema instanceof z.ZodEnum) return schema.options[0];
  if (schema instanceof z.ZodLiteral) return schema.value;
  if (schema instanceof z.ZodArray) return [sub(schema.element, '0')];
  if (schema instanceof z.ZodRecord) return { chave: sub(schema.valueSchema, 'chave') };
  if (schema instanceof z.ZodUnion) return payloadValido(schema.options[0], dicas, caminho);
  if (schema instanceof z.ZodDiscriminatedUnion) {
    return payloadValido(schema.options[0], dicas, caminho);
  }
  if (schema instanceof z.ZodUnknown || schema instanceof z.ZodAny) return 'qualquer';
  throw new Error(`payloadValido: tipo sem gerador em "${caminho}": ${schema.constructor.name}`);
}

/** Variantes a testar: cada opção de uma união na raiz conta como um contrato. */
export function variantes(schema: ZodTypeAny): ZodTypeAny[] {
  if (schema instanceof z.ZodDiscriminatedUnion || schema instanceof z.ZodUnion) {
    return [...schema.options];
  }
  return [schema];
}
