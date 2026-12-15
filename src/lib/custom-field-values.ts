import { z } from 'zod';
import type { CustomFieldDefinition } from '@/hooks/useCustomFields';

/** Limite de texto livre de um campo personalizado. */
export const CUSTOM_FIELD_TEXT_MAX = 500;

export type CustomFieldResult = { ok: true; value: string | null } | { ok: false; message: string };

const NUMERO = /^-?\d+(\.\d+)?$/;
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function dataValida(valor: string): boolean {
  const m = DATA_ISO.exec(valor);
  if (!m) return false;
  const [, ano, mes, dia] = m;
  const d = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)));
  return (
    d.getUTCFullYear() === Number(ano) &&
    d.getUTCMonth() === Number(mes) - 1 &&
    d.getUTCDate() === Number(dia)
  );
}

/** Opções válidas de um campo `select` (a tela admin grava "a, b, c" sem filtrar vazios). */
export function opcoesDoCampo(def: Pick<CustomFieldDefinition, 'options'>): string[] {
  return (def.options ?? []).map((o) => String(o).trim()).filter((o) => o.length > 0);
}

/** Schema Zod do valor (já aparado) de um campo não vazio, conforme o tipo da definição. */
function schemaDoTipo(def: CustomFieldDefinition): z.ZodType<string> {
  switch (def.field_type) {
    case 'number':
      return z
        .string()
        .transform((v) => v.replace(',', '.'))
        .refine((v) => NUMERO.test(v) && Number.isFinite(Number(v)), 'Informe um número válido');
    case 'date':
      return z.string().refine(dataValida, 'Informe uma data válida');
    case 'select': {
      const opcoes = opcoesDoCampo(def);
      return z.string().refine((v) => opcoes.includes(v), 'Selecione uma das opções');
    }
    case 'boolean':
      return z.enum(['true', 'false'], { message: 'Selecione Sim ou Não' });
    case 'text':
    default:
      return z.string().max(CUSTOM_FIELD_TEXT_MAX, `Máximo de ${CUSTOM_FIELD_TEXT_MAX} caracteres`);
  }
}

/**
 * Valida e normaliza o valor digitado de UM campo personalizado.
 * Vazio + obrigatório → erro; vazio + opcional → `null` (valor limpo).
 */
export function validarValorCampo(def: CustomFieldDefinition, bruto: string): CustomFieldResult {
  const valor = (bruto ?? '').trim();
  if (valor === '') {
    if (def.required) return { ok: false, message: 'Campo obrigatório' };
    return { ok: true, value: null };
  }
  const r = schemaDoTipo(def).safeParse(valor);
  if (!r.success) return { ok: false, message: r.error.issues[0]?.message ?? 'Valor inválido' };
  return { ok: true, value: r.data };
}

/** Valida todos os campos; devolve erros por `definition.id` e os valores normalizados. */
export function validarValoresCampos(
  defs: CustomFieldDefinition[],
  rascunho: Record<string, string>
): { erros: Record<string, string>; valores: Record<string, string | null> } {
  const erros: Record<string, string> = {};
  const valores: Record<string, string | null> = {};
  for (const def of defs) {
    const r = validarValorCampo(def, rascunho[def.id] ?? '');
    if ('message' in r) erros[def.id] = r.message;
    else valores[def.id] = r.value;
  }
  return { erros, valores };
}
