import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';

export type RegimeTributarioRow = Database['public']['Tables']['regimes_tributarios']['Row'];

/**
 * Regimes aceitos por `empresas.regime_tributario` (CHECK empresas_regime_tributario_check).
 * O `nome` gravado em `regimes_tributarios.regime_nome` precisa normalizar para o `value`
 * (mesma regra de `sync_regime_tributario_empresa`), senão o trigger não propaga o regime.
 */
export const REGIMES_TRIBUTARIOS = [
  { value: 'mei', nome: 'MEI' },
  { value: 'simples_nacional', nome: 'Simples Nacional' },
  { value: 'lucro_presumido', nome: 'Lucro Presumido' },
  { value: 'lucro_real', nome: 'Lucro Real' },
  { value: 'arbitrado', nome: 'Arbitrado' },
] as const;

export type RegimeValue = (typeof REGIMES_TRIBUTARIOS)[number]['value'];

const VALORES = REGIMES_TRIBUTARIOS.map((r) => r.value) as [RegimeValue, ...RegimeValue[]];

/** Espelha `lower(regexp_replace(btrim(regime_nome), '\s+', '_', 'g'))` do trigger. */
export function normalizarRegime(nome: string | null | undefined): string {
  return (nome ?? '').trim().replace(/\s+/g, '_').toLowerCase();
}

/** Regime canônico que o trigger reconheceria, ou `undefined` se o nome não propaga. */
export function regimeCanonico(nome: string | null | undefined): RegimeValue | undefined {
  const n = normalizarRegime(nome);
  return VALORES.find((v) => v === n);
}

export function nomeDoRegime(value: string | null | undefined): string {
  return REGIMES_TRIBUTARIOS.find((r) => r.value === value)?.nome ?? value ?? '—';
}

/** O trigger só propaga linhas ativas cujo nome é um regime válido. */
export function alteraCadastroDaEmpresa(regimeNome: string, ativo: boolean): boolean {
  return ativo && regimeCanonico(regimeNome) !== undefined;
}

const percentual = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === '') return null;
    const n = Number(v.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      ctx.addIssue({ code: 'custom', message: 'Informe um percentual entre 0 e 100.' });
      return z.NEVER;
    }
    return Math.round(n * 100) / 100;
  });

export const regimeFormSchema = z.object({
  regime: z.enum(VALORES, { error: 'Selecione o regime tributário.' }),
  reducao_cbs: percentual,
  reducao_ibs: percentual,
  data_inicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de início da vigência.')
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Data de início inválida.'),
  ativo: z.boolean(),
});

export type RegimeFormValues = {
  regime: string;
  reducao_cbs: string;
  reducao_ibs: string;
  data_inicio: string;
  ativo: boolean;
};

export type RegimePayload = {
  regime_nome: string;
  reducao_cbs: number | null;
  reducao_ibs: number | null;
  data_inicio: string;
  ativo: boolean;
};

export type ErrosFormulario = Partial<Record<keyof RegimeFormValues, string>>;

/** Exatamente um dos dois vem preenchido: `payload` (válido) ou `erros`. */
export interface ResultadoValidacao {
  payload?: RegimePayload;
  erros?: ErrosFormulario;
}

export function validarFormulario(values: RegimeFormValues): ResultadoValidacao {
  const r = regimeFormSchema.safeParse(values);
  if (!r.success) {
    const erros: ErrosFormulario = {};
    for (const issue of r.error.issues) {
      const campo = issue.path[0] as keyof RegimeFormValues | undefined;
      if (campo && !erros[campo]) erros[campo] = issue.message;
    }
    return { erros };
  }
  const d = r.data;
  return {
    payload: {
      regime_nome: nomeDoRegime(d.regime),
      reducao_cbs: d.reducao_cbs,
      reducao_ibs: d.reducao_ibs,
      data_inicio: d.data_inicio,
      ativo: d.ativo,
    },
  };
}

export function valoresIniciais(row?: RegimeTributarioRow | null): RegimeFormValues {
  return {
    regime: regimeCanonico(row?.regime_nome) ?? '',
    reducao_cbs: row?.reducao_cbs != null ? String(row.reducao_cbs) : '',
    reducao_ibs: row?.reducao_ibs != null ? String(row.reducao_ibs) : '',
    data_inicio: row?.data_inicio ?? '',
    ativo: row?.ativo ?? true,
  };
}

export function valoresDoPayload(p: RegimePayload): RegimeFormValues {
  return {
    regime: regimeCanonico(p.regime_nome) ?? '',
    reducao_cbs: p.reducao_cbs != null ? String(p.reducao_cbs) : '',
    reducao_ibs: p.reducao_ibs != null ? String(p.reducao_ibs) : '',
    data_inicio: p.data_inicio,
    ativo: p.ativo,
  };
}

/** `YYYY-MM-DD` -> `DD/MM/YYYY` sem passar por Date (evita deslocamento de fuso). */
export function formatarData(iso: string | null): string {
  if (!iso) return '—';
  const [a, m, d] = iso.split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

export function formatarPercentual(v: number | null): string {
  return v == null ? '—' : `${String(v).replace('.', ',')}%`;
}
