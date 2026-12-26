/**
 * Modelo puro do catálogo `public.beneficios_fiscais` (benefícios/incentivos
 * por UF). Constraints reais do banco espelhadas aqui:
 *  - codigo e nome obrigatórios; UNIQUE (codigo);
 *  - uf do enum `uf_brasil` (27 UFs) ou nula no banco; o formulário exige a UF porque a
 *    Consulta Rápida só devolve benefícios da UF consultada;
 *  - tipo em CREDITO_PRESUMIDO | CREDITO_OUTORGADO | REDUCAO_BASE | ISENCAO |
 *    DIFERIMENTO | ALIQUOTA_ZERO | SUSPENSAO | FINANCIAMENTO |
 *    INCENTIVO_MUNICIPAL | OUTRO;
 *  - percentual nulo ou fração entre 0 e 1 (o formulário trabalha em 0 a 100%);
 *  - criterios jsonb NOT NULL (objeto, default {});
 *  - vigente_de obrigatória; vigente_ate nula ou >= vigente_de.
 * Os limites de tamanho de texto são do formulário (o banco não os impõe).
 */
import { z } from 'zod';

import { Constants, type Json } from '@/integrations/supabase/types';

export const UFS_BENEFICIO = Constants.public.Enums.uf_brasil;
export type UfBeneficio = (typeof UFS_BENEFICIO)[number];

export const TIPOS_BENEFICIO = [
  'CREDITO_PRESUMIDO',
  'CREDITO_OUTORGADO',
  'REDUCAO_BASE',
  'ISENCAO',
  'DIFERIMENTO',
  'ALIQUOTA_ZERO',
  'SUSPENSAO',
  'FINANCIAMENTO',
  'INCENTIVO_MUNICIPAL',
  'OUTRO',
] as const;

export type TipoBeneficio = (typeof TIPOS_BENEFICIO)[number];

export const TIPO_BENEFICIO_LABEL: Record<TipoBeneficio, string> = {
  CREDITO_PRESUMIDO: 'Crédito presumido',
  CREDITO_OUTORGADO: 'Crédito outorgado',
  REDUCAO_BASE: 'Redução de base de cálculo',
  ISENCAO: 'Isenção',
  DIFERIMENTO: 'Diferimento',
  ALIQUOTA_ZERO: 'Alíquota zero',
  SUSPENSAO: 'Suspensão',
  FINANCIAMENTO: 'Financiamento',
  INCENTIVO_MUNICIPAL: 'Incentivo municipal',
  OUTRO: 'Outro',
};

export const rotuloTipoBeneficio = (tipo: string): string =>
  TIPO_BENEFICIO_LABEL[tipo as TipoBeneficio] ?? tipo;

/** Linha do catálogo já normalizada (percentual como fração 0 a 1). */
export interface BeneficioFiscal {
  id: string;
  codigo: string;
  nome: string;
  uf: UfBeneficio | null;
  tipo: string;
  descricao: string | null;
  percentual: number | null;
  criterios: Json;
  base_legal: string | null;
  vigente_de: string;
  vigente_ate: string | null;
}

export const COLUNAS_BENEFICIO =
  'id, codigo, nome, uf, tipo, descricao, percentual, criterios, base_legal, vigente_de, vigente_ate';

/** Valores como digitados no formulário (texto; percentual em 0 a 100). */
export interface BeneficioFormValues {
  codigo: string;
  nome: string;
  uf: string;
  tipo: string;
  descricao: string;
  percentual: string;
  criterios: string;
  base_legal: string;
  vigente_de: string;
  vigente_ate: string;
}

/** Payload gravável (colunas de `beneficios_fiscais`). */
export interface BeneficioInput {
  codigo: string;
  nome: string;
  uf: UfBeneficio | null;
  tipo: TipoBeneficio;
  descricao: string | null;
  percentual: number | null;
  criterios: NonNullable<Json>;
  base_legal: string | null;
  vigente_de: string;
  vigente_ate: string | null;
}

/** Data local de hoje em AAAA-MM-DD (sem passar por UTC). */
export function hojeIso(agora: Date = new Date()): string {
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

type Vigencia = Pick<BeneficioFiscal, 'vigente_de' | 'vigente_ate'>;

/** Vigente = começou e ainda não terminou (mesmo critério da edge function). */
export function beneficioVigente(b: Vigencia, hoje: string = hojeIso()): boolean {
  return b.vigente_de <= hoje && (b.vigente_ate === null || b.vigente_ate >= hoje);
}

/** Data de encerramento: hoje, mas nunca antes do início (constraint do banco). */
export function dataEncerramento(inicio: string, hoje: string = hojeIso()): string {
  return hoje < inicio ? inicio : hoje;
}

/** Só faz sentido encerrar o que ainda não terminou. */
export function podeEncerrar(
  b: Pick<BeneficioFiscal, 'vigente_ate'>,
  hoje: string = hojeIso()
): boolean {
  return b.vigente_ate === null || b.vigente_ate > hoje;
}

const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;

const textoOpcional = (max: number) =>
  z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().max(max, `Máximo de ${max} caracteres.`))
    .transform((s) => (s === '' ? null : s));

const percentualOpcional = z.string().transform((texto, ctx): number | null => {
  const t = texto.trim();
  if (t === '') return null;
  const n = Number(t.replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    ctx.addIssue({ code: 'custom', message: 'O percentual deve estar entre 0 e 100.' });
    return z.NEVER;
  }
  // Banco guarda fração (0 a 1); arredonda para evitar ruído de ponto flutuante.
  return Number((n / 100).toFixed(6));
});

const criteriosJson = z.string().transform((texto, ctx): NonNullable<Json> => {
  const t = texto.trim();
  if (t === '') return {};
  try {
    const valor: unknown = JSON.parse(t);
    if (valor !== null && typeof valor === 'object' && !Array.isArray(valor))
      return valor as NonNullable<Json>;
  } catch {
    /* cai na mensagem abaixo */
  }
  ctx.addIssue({ code: 'custom', message: 'Informe um objeto JSON válido (ex.: {"setor":"X"}).' });
  return z.NEVER;
});

export const beneficioFormSchema = z
  .object({
    codigo: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().min(2, 'Informe o código (mínimo 2 caracteres).').max(60, 'Máximo de 60.')),
    nome: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().min(2, 'Informe o nome (mínimo 2 caracteres).').max(200, 'Máximo de 200.')),
    uf: z.string().refine((v) => (UFS_BENEFICIO as readonly string[]).includes(v), {
      message: 'Selecione a UF.',
    }),
    tipo: z.enum(TIPOS_BENEFICIO, { error: 'Selecione o tipo.' }),
    descricao: textoOpcional(2000),
    percentual: percentualOpcional,
    criterios: criteriosJson,
    base_legal: textoOpcional(500),
    vigente_de: z.string().regex(REGEX_DATA, 'Informe o início da vigência.'),
    vigente_ate: z.string().transform((s) => (s.trim() === '' ? null : s.trim())),
  })
  .superRefine((v, ctx) => {
    if (v.vigente_ate === null) return;
    if (!REGEX_DATA.test(v.vigente_ate))
      ctx.addIssue({ code: 'custom', path: ['vigente_ate'], message: 'Data inválida.' });
    else if (v.vigente_ate < v.vigente_de)
      ctx.addIssue({
        code: 'custom',
        path: ['vigente_ate'],
        message: 'O fim da vigência não pode ser anterior ao início.',
      });
  });

export type ErrosBeneficioForm = Partial<Record<keyof BeneficioFormValues, string>>;

export type ResultadoBeneficioForm =
  { ok: true; valor: BeneficioInput } | { ok: false; erros: ErrosBeneficioForm };

/** Valida o formulário; devolve o payload tipado ou a primeira mensagem de cada campo. */
export function validarBeneficioForm(form: BeneficioFormValues): ResultadoBeneficioForm {
  const r = beneficioFormSchema.safeParse(form);
  if (r.success) {
    const d = r.data;
    return {
      ok: true,
      valor: {
        codigo: d.codigo,
        nome: d.nome,
        uf: d.uf as UfBeneficio,
        tipo: d.tipo,
        descricao: d.descricao,
        percentual: d.percentual,
        criterios: d.criterios,
        base_legal: d.base_legal,
        vigente_de: d.vigente_de,
        vigente_ate: d.vigente_ate,
      },
    };
  }
  const erros: ErrosBeneficioForm = {};
  for (const issue of r.error.issues) {
    const campo = issue.path[0] as keyof BeneficioFormValues | undefined;
    if (campo && !erros[campo]) erros[campo] = issue.message;
  }
  return { ok: false, erros };
}

export function formularioVazio(hoje: string = hojeIso()): BeneficioFormValues {
  return {
    codigo: '',
    nome: '',
    uf: '',
    tipo: '',
    descricao: '',
    percentual: '',
    criterios: '',
    base_legal: '',
    vigente_de: hoje,
    vigente_ate: '',
  };
}

const criteriosVazios = (c: Json): boolean =>
  c === null || (typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length === 0);

export function formularioDe(b: BeneficioFiscal): BeneficioFormValues {
  return {
    codigo: b.codigo,
    nome: b.nome,
    uf: b.uf ?? '',
    tipo: b.tipo,
    descricao: b.descricao ?? '',
    percentual: b.percentual === null ? '' : String(Number((b.percentual * 100).toFixed(4))),
    criterios: criteriosVazios(b.criterios) ? '' : JSON.stringify(b.criterios, null, 2),
    base_legal: b.base_legal ?? '',
    vigente_de: b.vigente_de,
    vigente_ate: b.vigente_ate ?? '',
  };
}

/** Fração (0 a 1) em percentual PT-BR; ausente vira travessão. */
export function formatarPercentualBeneficio(fracao: number | null | undefined): string {
  if (fracao === null || fracao === undefined || Number.isNaN(fracao)) return '—';
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(fracao * 100)}%`;
}

const textoOuNulo = (v: unknown): string | null =>
  v === null || v === undefined ? null : String(v);

/** `numeric` do PostgREST pode vir como string; normaliza para number. */
export function normalizarBeneficio(linha: Record<string, unknown>): BeneficioFiscal {
  return {
    id: String(linha.id),
    codigo: String(linha.codigo),
    nome: String(linha.nome),
    uf: textoOuNulo(linha.uf) as UfBeneficio | null,
    tipo: String(linha.tipo),
    descricao: textoOuNulo(linha.descricao),
    percentual:
      linha.percentual === null || linha.percentual === undefined ? null : Number(linha.percentual),
    criterios: (linha.criterios ?? {}) as Json,
    base_legal: textoOuNulo(linha.base_legal),
    vigente_de: String(linha.vigente_de),
    vigente_ate: textoOuNulo(linha.vigente_ate),
  };
}

export type FiltroSituacao = 'todos' | 'vigentes' | 'encerrados';

export interface FiltrosBeneficio {
  /** '' = todas; 'SEM_UF' = benefícios sem UF; senão a sigla. */
  uf: string;
  /** '' = todos os tipos. */
  tipo: string;
  situacao: FiltroSituacao;
  busca: string;
}

export const FILTROS_PADRAO: FiltrosBeneficio = { uf: '', tipo: '', situacao: 'todos', busca: '' };

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Aplica UF, tipo, situação (vigência) e busca livre (código, nome, base legal). */
export function filtrarBeneficios(
  itens: readonly BeneficioFiscal[],
  f: FiltrosBeneficio,
  hoje: string = hojeIso()
): BeneficioFiscal[] {
  const termo = semAcento(f.busca.trim());
  return itens.filter((b) => {
    if (f.uf === 'SEM_UF' ? b.uf !== null : f.uf !== '' && b.uf !== f.uf) return false;
    if (f.tipo !== '' && b.tipo !== f.tipo) return false;
    const vigente = beneficioVigente(b, hoje);
    if (f.situacao === 'vigentes' && !vigente) return false;
    if (f.situacao === 'encerrados' && vigente) return false;
    if (termo === '') return true;
    return semAcento(`${b.codigo} ${b.nome} ${b.base_legal ?? ''}`).includes(termo);
  });
}
