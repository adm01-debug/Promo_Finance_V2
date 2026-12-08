// Catálogo administrável de estratégias de elisão (public.estrategias_elisao).
// NÃO se cruza com estrategias_elisao_catalogo (motor): ver ../constants.ts.
import { z } from 'zod';
import type { Database, Json } from '@/integrations/supabase/types';

export type EstrategiaRow = Database['public']['Tables']['estrategias_elisao']['Row'];
export type EstrategiaInsert = Database['public']['Tables']['estrategias_elisao']['Insert'];
export type NivelRisco = Database['public']['Enums']['nivel_risco'];

// Valores reais no banco (SELECT distinct em 2026-12-07): enum nivel_risco,
// categoria (text livre, 5 valores em uso), regimes (CHECK estrategias_regimes_chk).
export const RISCOS = ['BAIXO', 'MEDIO', 'ALTO'] as const satisfies readonly NivelRisco[];
export const CATEGORIAS = [
  'EXPORTACAO',
  'INCENTIVO',
  'JUDICIAL',
  'OPERACIONAL',
  'SOCIETARIO',
] as const;
export const REGIMES = ['MEI', 'SIMPLES', 'PRESUMIDO', 'REAL', 'ARBITRADO'] as const;

export const RISCO_LABEL: Record<NivelRisco, string> = {
  BAIXO: 'Baixo',
  MEDIO: 'Médio',
  ALTO: 'Alto',
};
export const CATEGORIA_LABEL: Record<(typeof CATEGORIAS)[number], string> = {
  EXPORTACAO: 'Exportação',
  INCENTIVO: 'Incentivo',
  JUDICIAL: 'Judicial',
  OPERACIONAL: 'Operacional',
  SOCIETARIO: 'Societário',
};
export const REGIME_LABEL: Record<(typeof REGIMES)[number], string> = {
  MEI: 'MEI',
  SIMPLES: 'Simples Nacional',
  PRESUMIDO: 'Lucro Presumido',
  REAL: 'Lucro Real',
  ARBITRADO: 'Lucro Arbitrado',
};

export const rotuloCategoria = (c: string | null): string =>
  c === null ? 'Sem categoria' : ((CATEGORIA_LABEL as Record<string, string>)[c] ?? c);
export const rotuloRegime = (r: string): string => (REGIME_LABEL as Record<string, string>)[r] ?? r;

/** Valores do formulário (tudo string/boolean, como vêm dos inputs). */
export interface EstrategiaFormValues {
  codigo: string;
  nome: string;
  categoria: string;
  descricao: string;
  regimes: string[];
  /** Em pontos percentuais (0–100); no banco é fração (0–1). */
  economiaPercentual: string;
  risco: string;
  baseLegal: string;
  requisitos: string;
  ativo: boolean;
}

export const FORM_VAZIO: EstrategiaFormValues = {
  codigo: '',
  nome: '',
  categoria: '',
  descricao: '',
  regimes: [],
  economiaPercentual: '',
  risco: 'MEDIO',
  baseLegal: '',
  requisitos: '{}',
  ativo: true,
};

const numeroPtBr = (v: string): number => Number(v.replace(',', '.'));
const textoOuNulo = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `No máximo ${max} caracteres`)
    .transform((v) => (v === '' ? null : v));

/** `codigosEmUso`: códigos das outras estratégias (exclui a que está sendo editada). */
export function criarEstrategiaSchema(codigosEmUso: readonly string[]) {
  const usados = new Set(codigosEmUso.map((c) => c.toUpperCase()));
  return z.object({
    codigo: z
      .string()
      .trim()
      .min(1, 'Informe o código')
      .max(60, 'No máximo 60 caracteres')
      .regex(/^[A-Z0-9_]+$/, 'Use apenas letras maiúsculas, números e _')
      .refine((c) => !usados.has(c), 'Já existe uma estratégia com este código'),
    nome: z.string().trim().min(1, 'Informe o nome').max(200, 'No máximo 200 caracteres'),
    categoria: z
      .union([z.literal(''), z.enum(CATEGORIAS)], { error: 'Categoria inválida' })
      .transform((v) => (v === '' ? null : v)),
    descricao: textoOuNulo(2000),
    regimes: z.array(z.enum(REGIMES)).min(1, 'Selecione ao menos um regime'),
    economiaPercentual: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        if (v === '') return;
        const n = numeroPtBr(v);
        if (!Number.isFinite(n)) ctx.addIssue({ code: 'custom', message: 'Informe um número' });
        else if (n < 0) ctx.addIssue({ code: 'custom', message: 'Não pode ser negativa' });
        else if (n > 100) ctx.addIssue({ code: 'custom', message: 'No máximo 100%' });
      })
      .transform((v) => (v === '' ? null : Number((numeroPtBr(v) / 100).toFixed(6)))),
    risco: z.enum(RISCOS, { error: 'Selecione o risco' }),
    baseLegal: textoOuNulo(1000),
    requisitos: z
      .string()
      .trim()
      .transform((v, ctx): Record<string, Json | undefined> => {
        if (v === '') return {};
        try {
          const parsed: unknown = JSON.parse(v);
          if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, Json | undefined>;
          }
        } catch {
          // cai na mensagem abaixo
        }
        ctx.addIssue({
          code: 'custom',
          message: 'Informe um objeto JSON válido (ex.: {"prazo_meses": 3})',
        });
        return z.NEVER;
      }),
    ativo: z.boolean(),
  });
}

export type EstrategiaFormSaida = z.output<ReturnType<typeof criarEstrategiaSchema>>;

export function formParaPayload(v: EstrategiaFormSaida): EstrategiaInsert {
  return {
    codigo: v.codigo,
    nome: v.nome,
    categoria: v.categoria,
    descricao: v.descricao,
    regimes_aplicaveis: v.regimes,
    economia_estimada_percentual: v.economiaPercentual,
    risco: v.risco,
    base_legal: v.baseLegal,
    requisitos: v.requisitos as NonNullable<Json>,
    ativo: v.ativo,
  };
}

export function estrategiaParaForm(row: EstrategiaRow): EstrategiaFormValues {
  return {
    codigo: row.codigo,
    nome: row.nome,
    categoria: row.categoria ?? '',
    descricao: row.descricao ?? '',
    regimes: row.regimes_aplicaveis,
    economiaPercentual:
      row.economia_estimada_percentual === null
        ? ''
        : String(Number((row.economia_estimada_percentual * 100).toFixed(4))),
    risco: row.risco,
    baseLegal: row.base_legal ?? '',
    requisitos: JSON.stringify(row.requisitos ?? {}, null, 2),
    ativo: row.ativo,
  };
}

export interface LinhaRequisito {
  rotulo: string;
  valor: string;
}

const ROTULO_REQUISITO: Record<string, string> = {
  formula: 'Fórmula',
  reforma: 'Impacto da Reforma Tributária',
  criterios: 'Critérios',
  prazo_meses: 'Prazo (meses)',
  custo_estimado: 'Custo estimado',
};

const humanizar = (chave: string): string => {
  const t = chave.replace(/_/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function formatarValor(chave: string, valor: Json): string {
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (typeof valor === 'number') {
    return chave === 'custo_estimado' || chave.includes('minim')
      ? valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
      : valor.toLocaleString('pt-BR');
  }
  if (Array.isArray(valor)) return valor.map((i) => String(i)).join(', ');
  return String(valor);
}

/** Achata o jsonb `requisitos` em linhas rótulo/valor legíveis (objetos aninhados viram "Pai · filho"). */
export function formatarRequisitos(requisitos: Json, prefixo = ''): LinhaRequisito[] {
  if (requisitos === null || typeof requisitos !== 'object' || Array.isArray(requisitos)) {
    return [];
  }
  const linhas: LinhaRequisito[] = [];
  for (const [chave, valor] of Object.entries(requisitos)) {
    if (valor === undefined || valor === null) continue;
    const rotulo = `${prefixo}${ROTULO_REQUISITO[chave] ?? humanizar(chave)}`;
    if (typeof valor === 'object' && !Array.isArray(valor)) {
      linhas.push(...formatarRequisitos(valor, `${rotulo} · `));
    } else {
      linhas.push({ rotulo, valor: formatarValor(chave, valor) });
    }
  }
  return linhas;
}
