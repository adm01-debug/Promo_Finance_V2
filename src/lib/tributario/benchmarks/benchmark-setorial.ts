/**
 * Modelo puro do catálogo `public.benchmarks_setoriais` (carga tributária por
 * CNAE/regime). Constraints reais do banco espelhadas aqui:
 *  - cnae_prefix ~ '^[0-9]{2,7}$'; setor de 2 a 160 caracteres;
 *  - regime em simples_nacional | lucro_presumido | lucro_real | mei | arbitrado;
 *  - carga_media_pct (obrigatória), carga_p25_pct e carga_p75_pct entre 0 e 100;
 *  - carga_p75_pct >= carga_p25_pct quando ambos preenchidos;
 *  - vigencia_fim >= vigencia_inicio; UNIQUE (cnae_prefix, regime, vigencia_inicio).
 * Além do banco, o formulário exige p25 <= média <= p75 e p25 <= mediana <= p75
 * quando preenchidos (a `mediana` é lida por `comparar-benchmark-setorial`).
 */
import { z } from 'zod';

export const REGIMES_BENCHMARK = [
  'simples_nacional',
  'lucro_presumido',
  'lucro_real',
  'mei',
  'arbitrado',
] as const;

export type RegimeBenchmark = (typeof REGIMES_BENCHMARK)[number];

export const REGIME_BENCHMARK_LABEL: Record<RegimeBenchmark, string> = {
  simples_nacional: 'Simples Nacional',
  lucro_presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
  mei: 'MEI',
  arbitrado: 'Lucro Arbitrado',
};

/** Valor de `indicador` (NOT NULL, sem default) das linhas já existentes. */
export const INDICADOR_PADRAO = 'carga_tributaria_total';

export interface BenchmarkSetorial {
  id: string;
  setor: string;
  cnae_prefix: string;
  regime: string;
  carga_media_pct: number;
  carga_p25_pct: number | null;
  mediana: number | null;
  carga_p75_pct: number | null;
  vigencia_inicio: string;
  vigencia_fim: string | null;
  fonte: string | null;
}

export const COLUNAS_BENCHMARK =
  'id, setor, cnae_prefix, regime, carga_media_pct, carga_p25_pct, mediana, carga_p75_pct, vigencia_inicio, vigencia_fim, fonte';

/** Valores como digitados no formulário (texto). */
export interface BenchmarkFormValues {
  setor: string;
  cnae_prefix: string;
  regime: string;
  carga_media_pct: string;
  carga_p25_pct: string;
  mediana: string;
  carga_p75_pct: string;
  vigencia_inicio: string;
  vigencia_fim: string;
  fonte: string;
}

/** Payload gravável (colunas de `benchmarks_setoriais`). */
export interface BenchmarkInput {
  setor: string;
  cnae_prefix: string;
  regime: RegimeBenchmark;
  carga_media_pct: number;
  carga_p25_pct: number | null;
  mediana: number | null;
  carga_p75_pct: number | null;
  vigencia_inicio: string;
  vigencia_fim: string | null;
  fonte: string | null;
}

/** Data local de hoje em AAAA-MM-DD (sem passar por UTC). */
export function hojeIso(agora: Date = new Date()): string {
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/** Vigente = começou e ainda não terminou (mesmo critério das edge functions). */
export function estaVigente(
  b: Pick<BenchmarkSetorial, 'vigencia_inicio' | 'vigencia_fim'>,
  hoje: string = hojeIso()
): boolean {
  return b.vigencia_inicio <= hoje && (b.vigencia_fim === null || b.vigencia_fim >= hoje);
}

/** Data de encerramento: hoje, mas nunca antes do início (constraint do banco). */
export function dataEncerramento(inicio: string, hoje: string = hojeIso()): string {
  return hoje < inicio ? inicio : hoje;
}

/** Só faz sentido encerrar o que ainda não terminou. */
export function podeEncerrar(
  b: Pick<BenchmarkSetorial, 'vigencia_fim'>,
  hoje: string = hojeIso()
): boolean {
  return b.vigencia_fim === null || b.vigencia_fim > hoje;
}

const textoParaNumero = (texto: string): number | null => {
  const t = texto.trim();
  return t === '' ? null : Number(t.replace(',', '.'));
};

const percentualOpcional = (rotulo: string) =>
  z.string().transform((texto, ctx): number | null => {
    const n = textoParaNumero(texto);
    if (n === null) return null;
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      ctx.addIssue({ code: 'custom', message: `${rotulo} deve estar entre 0 e 100.` });
      return z.NEVER;
    }
    return n;
  });

const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;

export const benchmarkFormSchema = z
  .object({
    setor: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().min(2, 'Informe o setor (mínimo 2 caracteres).').max(160, 'Máximo de 160.')),
    cnae_prefix: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().regex(/^[0-9]{2,7}$/, 'O CNAE deve ter de 2 a 7 dígitos numéricos.')),
    regime: z.enum(REGIMES_BENCHMARK, { error: 'Selecione o regime.' }),
    carga_media_pct: percentualOpcional('A carga média').refine((n) => n !== null, {
      message: 'Informe a carga média (%).',
    }),
    carga_p25_pct: percentualOpcional('O P25'),
    mediana: percentualOpcional('A mediana'),
    carga_p75_pct: percentualOpcional('O P75'),
    vigencia_inicio: z.string().regex(REGEX_DATA, 'Informe o início da vigência.'),
    vigencia_fim: z.string().transform((s) => (s.trim() === '' ? null : s.trim())),
    fonte: z.string().transform((s) => (s.trim() === '' ? null : s.trim())),
  })
  .superRefine((v, ctx) => {
    const { carga_p25_pct: p25, carga_p75_pct: p75, carga_media_pct: media, mediana } = v;
    const erro = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (p25 !== null && p75 !== null && p25 > p75)
      erro('carga_p75_pct', 'O P75 deve ser maior ou igual ao P25.');
    if (media !== null && p25 !== null && p25 > media)
      erro('carga_media_pct', 'A média deve ser maior ou igual ao P25.');
    if (media !== null && p75 !== null && media > p75)
      erro('carga_media_pct', 'A média deve ser menor ou igual ao P75.');
    if (mediana !== null && p25 !== null && mediana < p25)
      erro('mediana', 'A mediana deve ser maior ou igual ao P25.');
    if (mediana !== null && p75 !== null && mediana > p75)
      erro('mediana', 'A mediana deve ser menor ou igual ao P75.');
    if (v.vigencia_fim !== null) {
      if (!REGEX_DATA.test(v.vigencia_fim)) erro('vigencia_fim', 'Data inválida.');
      else if (v.vigencia_fim < v.vigencia_inicio)
        erro('vigencia_fim', 'O fim da vigência não pode ser anterior ao início.');
    }
  });

export type ErrosBenchmarkForm = Partial<Record<keyof BenchmarkFormValues, string>>;

export type ResultadoForm =
  { ok: true; valor: BenchmarkInput } | { ok: false; erros: ErrosBenchmarkForm };

/** Valida o formulário; devolve o payload tipado ou a primeira mensagem de cada campo. */
export function validarBenchmarkForm(form: BenchmarkFormValues): ResultadoForm {
  const r = benchmarkFormSchema.safeParse(form);
  if (r.success) {
    const d = r.data;
    return {
      ok: true,
      valor: {
        setor: d.setor,
        cnae_prefix: d.cnae_prefix,
        regime: d.regime,
        carga_media_pct: d.carga_media_pct as number,
        carga_p25_pct: d.carga_p25_pct,
        mediana: d.mediana,
        carga_p75_pct: d.carga_p75_pct,
        vigencia_inicio: d.vigencia_inicio,
        vigencia_fim: d.vigencia_fim,
        fonte: d.fonte,
      },
    };
  }
  const erros: ErrosBenchmarkForm = {};
  for (const issue of r.error.issues) {
    const campo = issue.path[0] as keyof BenchmarkFormValues | undefined;
    if (campo && !erros[campo]) erros[campo] = issue.message;
  }
  return { ok: false, erros };
}

const numeroParaTexto = (n: number | null): string => (n === null ? '' : String(n));

export function formularioVazio(hoje: string = hojeIso()): BenchmarkFormValues {
  return {
    setor: '',
    cnae_prefix: '',
    regime: '',
    carga_media_pct: '',
    carga_p25_pct: '',
    mediana: '',
    carga_p75_pct: '',
    vigencia_inicio: hoje,
    vigencia_fim: '',
    fonte: '',
  };
}

export function formularioDe(b: BenchmarkSetorial): BenchmarkFormValues {
  return {
    setor: b.setor,
    cnae_prefix: b.cnae_prefix,
    regime: b.regime,
    carga_media_pct: numeroParaTexto(b.carga_media_pct),
    carga_p25_pct: numeroParaTexto(b.carga_p25_pct),
    mediana: numeroParaTexto(b.mediana),
    carga_p75_pct: numeroParaTexto(b.carga_p75_pct),
    vigencia_inicio: b.vigencia_inicio,
    vigencia_fim: b.vigencia_fim ?? '',
    fonte: b.fonte ?? '',
  };
}

/** Percentuais em PT-BR; ausente vira travessão. */
export function formatarPct(n: number | null): string {
  if (n === null) return '—';
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(n)}%`;
}

/** `numeric` do PostgREST pode vir como string; normaliza para number. */
export function normalizarBenchmark(linha: Record<string, unknown>): BenchmarkSetorial {
  const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
  return {
    id: String(linha.id),
    setor: String(linha.setor),
    cnae_prefix: String(linha.cnae_prefix),
    regime: String(linha.regime),
    carga_media_pct: Number(linha.carga_media_pct),
    carga_p25_pct: num(linha.carga_p25_pct),
    mediana: num(linha.mediana),
    carga_p75_pct: num(linha.carga_p75_pct),
    vigencia_inicio: String(linha.vigencia_inicio),
    vigencia_fim: (linha.vigencia_fim as string | null) ?? null,
    fonte: (linha.fonte as string | null) ?? null,
  };
}
