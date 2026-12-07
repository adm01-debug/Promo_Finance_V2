import { z } from 'zod';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Json } from '@/integrations/supabase/types';
import type { NotaFiscalOCR } from '@/hooks/useProcessarNFOCR';

export type StatusNFOCR = 'pendente' | 'processando' | 'processada' | 'erro';

export const STATUS_LABEL: Record<string, string> = {
  pendente: 'Pendente',
  processando: 'Processando',
  processada: 'Processada',
  // valor legado gravado pela Edge Function antes do CHECK da tabela
  sucesso: 'Processada',
  erro: 'Erro',
};

export function statusLabel(status: string | null): string {
  return (status && STATUS_LABEL[status]) || status || '—';
}

export function statusVariant(status: string | null): 'default' | 'destructive' | 'secondary' {
  if (status === 'processada' || status === 'sucesso') return 'default';
  if (status === 'erro') return 'destructive';
  return 'secondary';
}

function asRecord(v: Json | null | undefined): Record<string, Json | undefined> {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, Json | undefined>)
    : {};
}

const str = (v: Json | undefined | null): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v : null;
const num = (v: Json | undefined | null): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

const dataIso = (v: Json | undefined): string | null => {
  const m = str(v)?.match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
};

/** Campos de exibição: colunas da tabela e, na falta delas, o JSON extraído pela IA. */
export interface ResumoNF {
  numero: string | null;
  emitenteNome: string | null;
  emitenteCnpj: string | null;
  valorTotal: number | null;
  dataEmissao: string | null;
}

export function resumoNota(nf: NotaFiscalOCR): ResumoNF {
  const dx = asRecord(nf.dados_extraidos);
  return {
    numero: nf.numero ?? str(dx.numero_nf),
    emitenteNome: nf.nome_emitente ?? nf.emitente_nome ?? str(dx.razao_social_emissor),
    emitenteCnpj: nf.cnpj_emitente ?? nf.emitente_cnpj ?? str(dx.cnpj_emissor),
    valorTotal: nf.valor_total ?? num(dx.valor_total),
    dataEmissao: nf.data_emissao ?? dataIso(dx.data_emissao),
  };
}

export interface ItemNF {
  descricao: string;
  quantidade: number | null;
  valorUnitario: number | null;
  valorTotal: number | null;
}

export function normalizarItens(itens: Json | null | undefined): ItemNF[] {
  if (!Array.isArray(itens)) return [];
  return itens.map((raw, i) => {
    const it = asRecord(raw);
    return {
      descricao: str(it.descricao) ?? str(it.descricao_produto) ?? str(it.nome) ?? `Item ${i + 1}`,
      quantidade: num(it.quantidade),
      valorUnitario: num(it.valor_unitario) ?? num(it.valor_unit),
      valorTotal: num(it.valor_total) ?? num(it.valor),
    };
  });
}

export interface ImpostoNF {
  nome: string;
  valor: number;
}

/** ICMS/PIS/COFINS/IPI das colunas, mais outros impostos do JSON extraído. */
export function impostosNota(nf: NotaFiscalOCR): ImpostoNF[] {
  const base: Array<[string, number | null]> = [
    ['ICMS', nf.valor_icms],
    ['PIS', nf.valor_pis],
    ['COFINS', nf.valor_cofins],
    ['IPI', nf.valor_ipi],
  ];
  const lista: ImpostoNF[] = base.flatMap(([nome, valor]) =>
    valor != null ? [{ nome, valor }] : []
  );
  const extra = asRecord(asRecord(nf.dados_extraidos).impostos);
  for (const [k, v] of Object.entries(extra)) {
    const nome = k.toUpperCase();
    if (typeof v === 'number' && !lista.some((i) => i.nome === nome)) {
      lista.push({ nome, valor: v });
    }
  }
  return lista;
}

/** Só links http(s) viram âncora; `inline:nome` e vazio não são arquivos acessíveis. */
export function arquivoLink(nf: NotaFiscalOCR): string | null {
  const url = nf.arquivo_url?.trim();
  return url && /^https?:\/\//i.test(url) ? url : null;
}

// ---- Formulário de correção ----

export const CAMPOS_TEXTO = [
  'numero',
  'serie',
  'chave_acesso',
  'nome_emitente',
  'cnpj_emitente',
  'nome_destinatario',
  'cnpj_destinatario',
  'data_emissao',
] as const;
export const CAMPOS_VALOR = [
  'valor_total',
  'valor_icms',
  'valor_pis',
  'valor_cofins',
  'valor_ipi',
] as const;

export type CampoNF = (typeof CAMPOS_TEXTO)[number] | (typeof CAMPOS_VALOR)[number];
export type FormNF = Record<CampoNF, string>;

const soDigitos = (s: string) => s.replace(/\D/g, '');
const opcional = (s: string) => (s.trim() === '' ? null : s.trim());

const digitos = (n: number, msg: string) =>
  z
    .string()
    .transform(soDigitos)
    .refine((d) => d === '' || d.length === n, msg)
    .transform((d) => (d === '' ? null : d));

const valor = z
  .string()
  .transform((s) => {
    const t = s.trim();
    return t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  })
  .refine((s) => s === '' || (Number.isFinite(Number(s)) && Number(s) >= 0), 'Valor inválido')
  .transform((s) => (s === '' ? null : Number(s)));

export const notaFiscalOCRSchema = z.object({
  numero: z.string().transform(opcional),
  serie: z.string().transform(opcional),
  chave_acesso: digitos(44, 'Chave de acesso deve ter 44 dígitos'),
  nome_emitente: z.string().transform(opcional),
  cnpj_emitente: digitos(14, 'CNPJ deve ter 14 dígitos'),
  nome_destinatario: z.string().transform(opcional),
  cnpj_destinatario: digitos(14, 'CNPJ deve ter 14 dígitos'),
  data_emissao: z
    .string()
    .refine((s) => s === '' || /^\d{4}-\d{2}-\d{2}$/.test(s), 'Data inválida')
    .transform(opcional),
  valor_total: valor,
  valor_icms: valor,
  valor_pis: valor,
  valor_cofins: valor,
  valor_ipi: valor,
});

export type AtualizacaoNF = z.output<typeof notaFiscalOCRSchema>;

const fmtValor = (v: number | null): string => (v == null ? '' : String(v).replace('.', ','));

export function formDaNota(nf: NotaFiscalOCR): FormNF {
  const r = resumoNota(nf);
  return {
    numero: r.numero ?? '',
    serie: nf.serie ?? '',
    chave_acesso: nf.chave_acesso ?? '',
    nome_emitente: r.emitenteNome ?? '',
    cnpj_emitente: r.emitenteCnpj ?? '',
    nome_destinatario: nf.nome_destinatario ?? '',
    cnpj_destinatario: nf.cnpj_destinatario ?? '',
    data_emissao: r.dataEmissao ?? '',
    valor_total: fmtValor(r.valorTotal),
    valor_icms: fmtValor(nf.valor_icms),
    valor_pis: fmtValor(nf.valor_pis),
    valor_cofins: fmtValor(nf.valor_cofins),
    valor_ipi: fmtValor(nf.valor_ipi),
  };
}

export type ResultadoForm =
  { ok: true; dados: AtualizacaoNF } | { ok: false; erros: Partial<Record<CampoNF, string>> };

export function validarForm(form: FormNF): ResultadoForm {
  const r = notaFiscalOCRSchema.safeParse(form);
  if (r.success) return { ok: true, dados: r.data };
  const erros: Partial<Record<CampoNF, string>> = {};
  for (const issue of r.error.issues) {
    const campo = issue.path[0] as CampoNF | undefined;
    if (campo && !erros[campo]) erros[campo] = issue.message;
  }
  return { ok: false, erros };
}

export const fmtBRL = (v: number | null): string => (v == null ? '—' : formatCurrency(v));
export const fmtData = (v: string | null): string => (v ? formatDate(v) : '—');
