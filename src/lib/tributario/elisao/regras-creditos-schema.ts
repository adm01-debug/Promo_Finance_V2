// Formulário e validação do cadastro de regras de crédito (public.elisao_regras_creditos).
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import {
  normalizarNcmRegra,
  normalizarPrefixoNcm,
  validarCstCsosnRegra,
  validarNcmExatoRegra,
  validarPrefixoNcmRegra,
} from './regras-creditos';

export type RegraCreditoRow = Database['public']['Tables']['elisao_regras_creditos']['Row'];
export type RegraCreditoInsert = Database['public']['Tables']['elisao_regras_creditos']['Insert'];

/** Tipos de crédito oferecidos no cadastro (coluna `tipo_credito` é texto livre no banco). */
export const TIPOS_CREDITO = ['ICMS', 'PIS_COFINS', 'IPI', 'IBS_CBS', 'OUTRO'] as const;
export const TIPO_CREDITO_LABEL: Record<(typeof TIPOS_CREDITO)[number], string> = {
  ICMS: 'ICMS',
  PIS_COFINS: 'PIS/COFINS',
  IPI: 'IPI',
  IBS_CBS: 'IBS/CBS',
  OUTRO: 'Outro',
};

export const rotuloTipoCredito = (tipo: string | null): string =>
  tipo === null || tipo === ''
    ? 'Não informado'
    : ((TIPO_CREDITO_LABEL as Record<string, string>)[tipo] ?? tipo);

/** Valores do formulário (tudo string/boolean, como vêm dos inputs). */
export interface RegraCreditoFormValues {
  codigo: string;
  nome: string;
  descricao: string;
  ncm: string;
  ncmPrefixo: string;
  cstCsosn: string;
  metodologia: string;
  fundamentoLegal: string;
  baseLegal: string;
  /** Percentual 0–100, aceita vírgula. */
  aliquota: string;
  tipoCredito: string;
  ativo: boolean;
}

export const FORM_REGRA_VAZIO: RegraCreditoFormValues = {
  codigo: '',
  nome: '',
  descricao: '',
  ncm: '',
  ncmPrefixo: '',
  cstCsosn: '',
  metodologia: '',
  fundamentoLegal: '',
  baseLegal: '',
  aliquota: '',
  tipoCredito: '',
  ativo: true,
};

const numeroPtBr = (v: string): number => Number(v.replace(',', '.'));

const textoOuNulo = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `No máximo ${max} caracteres`)
    .transform((v) => (v === '' ? null : v));

/** `codigosEmUso`: códigos das outras regras (exclui a que está sendo editada). */
export function criarRegraCreditoSchema(codigosEmUso: readonly string[]) {
  const usados = new Set(codigosEmUso.map((c) => c.toUpperCase()));
  return z
    .object({
      codigo: z
        .string()
        .trim()
        .min(1, 'Informe o código')
        .max(60, 'No máximo 60 caracteres')
        .regex(/^[A-Z0-9_-]+$/, 'Use apenas letras maiúsculas, números, - e _')
        .refine((c) => !usados.has(c), 'Já existe uma regra com este código'),
      nome: z.string().trim().min(1, 'Informe o nome').max(200, 'No máximo 200 caracteres'),
      descricao: textoOuNulo(2000),
      ncm: z
        .string()
        .trim()
        .superRefine((v, ctx) => {
          const erro = validarNcmExatoRegra(v);
          if (erro) ctx.addIssue({ code: 'custom', message: erro });
        })
        .transform((v) => (v === '' ? null : normalizarNcmRegra(v))),
      ncmPrefixo: z
        .string()
        .trim()
        .superRefine((v, ctx) => {
          const erro = validarPrefixoNcmRegra(v);
          if (erro) ctx.addIssue({ code: 'custom', message: erro });
        })
        .transform((v) => (v === '' ? null : normalizarPrefixoNcm(v))),
      cstCsosn: z
        .string()
        .trim()
        .superRefine((v, ctx) => {
          const erro = validarCstCsosnRegra(v);
          if (erro) ctx.addIssue({ code: 'custom', message: erro });
        })
        .transform((v) => (v === '' ? null : v)),
      metodologia: textoOuNulo(2000),
      fundamentoLegal: textoOuNulo(1000),
      baseLegal: textoOuNulo(1000),
      aliquota: z
        .string()
        .trim()
        .superRefine((v, ctx) => {
          if (v === '') return;
          const n = numeroPtBr(v);
          if (!Number.isFinite(n)) ctx.addIssue({ code: 'custom', message: 'Informe um número' });
          else if (n < 0) ctx.addIssue({ code: 'custom', message: 'Não pode ser negativa' });
          else if (n > 100) ctx.addIssue({ code: 'custom', message: 'No máximo 100%' });
        })
        .transform((v) => (v === '' ? null : Number(numeroPtBr(v).toFixed(4)))),
      tipoCredito: z
        .string()
        .trim()
        .max(60, 'No máximo 60 caracteres')
        .transform((v) => (v === '' ? null : v)),
      ativo: z.boolean(),
    })
    .superRefine((v, ctx) => {
      if (v.ncm !== null && v.ncmPrefixo !== null && !v.ncm.startsWith(v.ncmPrefixo)) {
        ctx.addIssue({
          code: 'custom',
          path: ['ncmPrefixo'],
          message: 'O prefixo deve ser o início do NCM exato informado',
        });
      }
    });
}

export type RegraCreditoFormSaida = z.output<ReturnType<typeof criarRegraCreditoSchema>>;

export function formParaPayloadRegra(v: RegraCreditoFormSaida): RegraCreditoInsert {
  return {
    codigo: v.codigo,
    nome: v.nome,
    descricao: v.descricao,
    ncm: v.ncm,
    ncm_prefixo: v.ncmPrefixo,
    cst_csosn: v.cstCsosn,
    metodologia: v.metodologia,
    fundamento_legal: v.fundamentoLegal,
    base_legal: v.baseLegal,
    aliquota: v.aliquota,
    tipo_credito: v.tipoCredito,
    ativo: v.ativo,
  };
}

export function regraParaForm(row: RegraCreditoRow): RegraCreditoFormValues {
  return {
    codigo: row.codigo,
    nome: row.nome,
    descricao: row.descricao ?? '',
    // "00000000" é o curinga histórico do catálogo: no formulário vira "qualquer NCM" (vazio).
    ncm: normalizarNcmRegra(row.ncm) ?? '',
    ncmPrefixo: row.ncm_prefixo ?? '',
    cstCsosn: row.cst_csosn ?? '',
    metodologia: row.metodologia ?? '',
    fundamentoLegal: row.fundamento_legal ?? '',
    baseLegal: row.base_legal ?? '',
    aliquota: row.aliquota === null ? '' : String(row.aliquota).replace('.', ','),
    tipoCredito: row.tipo_credito ?? '',
    ativo: row.ativo,
  };
}

/** NCM da regra para exibição: exato, prefixo ou "Qualquer NCM". */
export function descreverNcmRegra(row: Pick<RegraCreditoRow, 'ncm' | 'ncm_prefixo'>): string {
  const exato = normalizarNcmRegra(row.ncm);
  if (exato) return `${exato.slice(0, 4)}.${exato.slice(4, 6)}.${exato.slice(6)}`;
  const prefixo = normalizarPrefixoNcm(row.ncm_prefixo);
  return prefixo ? `${prefixo}*` : 'Qualquer NCM';
}
