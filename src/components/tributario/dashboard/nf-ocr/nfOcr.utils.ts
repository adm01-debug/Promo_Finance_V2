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

// ---------------------------------------------------------------------------
// Onde vivem os dados da nota
//
// A migration 20261209160000_a7_colunas_inexistentes (PR #843) dropou as 16
// colunas do esquema antigo da NF — numero, serie, chave_acesso, emitente,
// destinatario, valor_total, os quatro impostos e itens — alegando que nenhum
// codigo as lia. Liam: esta tela e o formulario de correcao. Depois do drop o
// unico lugar onde esse conteudo existe e `dados_extraidos` (jsonb), que e
// tambem o que a Edge Function `processar-nf-ocr` grava.
//
// Logo as chaves do jsonb passam a ser o contrato. As canonicas sao as da Edge
// Function; as variantes antigas sao aceitas SOMENTE na leitura, para nao
// perder o que ficou gravado antes, e sao apagadas quando o usuario corrige o
// campo (senao o alias legado voltaria a sobrepor a correcao na proxima
// leitura).
// ---------------------------------------------------------------------------

/** Variantes aceitas na leitura, por chave canonica. */
const ALIASES: Record<string, readonly string[]> = {
  numero_nf: ['numero'],
  razao_social_emissor: ['nome_emitente', 'emitente_nome'],
  cnpj_emissor: ['cnpj_emitente', 'emitente_cnpj'],
  razao_social_tomador: ['nome_destinatario', 'razao_social_destinatario'],
  cnpj_tomador: ['cnpj_destinatario'],
};

/** Impostos com campo proprio no formulario, na ordem de exibicao. */
export const IMPOSTOS_PRINCIPAIS = ['ICMS', 'PIS', 'COFINS', 'IPI'] as const;

function asRecord(v: Json | null | undefined): Record<string, Json | undefined> {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, Json | undefined>)
    : {};
}

/** Copia de um objeto jsonb sem as chaves `undefined`, pronta para gravar. */
function objetoLimpo(v: Json | null | undefined): Record<string, Json> {
  const out: Record<string, Json> = {};
  for (const [k, val] of Object.entries(asRecord(v))) {
    if (val !== undefined) out[k] = val;
  }
  return out;
}

/**
 * O extrator e um modelo de linguagem: o mesmo campo volta as vezes como
 * numero e as vezes como texto. Aceitar as duas formas aqui evita que a tela
 * mostre "—" para um dado que existe.
 */
const str = (v: Json | undefined | null): string | null => {
  if (typeof v === 'string') return v.trim() !== '' ? v : null;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
};
const num = (v: Json | undefined | null): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

const dataIso = (v: Json | undefined): string | null => {
  const m = str(v)?.match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
};

/** Valor da chave canonica ou, na falta dela, da primeira variante presente. */
function doJson(dx: Record<string, Json | undefined>, chave: string): Json | undefined {
  if (dx[chave] != null) return dx[chave];
  for (const alias of ALIASES[chave] ?? []) {
    if (dx[alias] != null) return dx[alias];
  }
  return undefined;
}

/** Campos de exibicao da nota, todos lidos de `dados_extraidos`. */
export interface ResumoNF {
  numero: string | null;
  serie: string | null;
  chaveAcesso: string | null;
  emitenteNome: string | null;
  emitenteCnpj: string | null;
  destinatarioNome: string | null;
  destinatarioCnpj: string | null;
  valorTotal: number | null;
  dataEmissao: string | null;
}

export function resumoNota(nf: NotaFiscalOCR): ResumoNF {
  const dx = asRecord(nf.dados_extraidos);
  return {
    numero: str(doJson(dx, 'numero_nf')),
    serie: str(doJson(dx, 'serie')),
    chaveAcesso: str(doJson(dx, 'chave_acesso')),
    emitenteNome: str(doJson(dx, 'razao_social_emissor')),
    emitenteCnpj: str(doJson(dx, 'cnpj_emissor')),
    destinatarioNome: str(doJson(dx, 'razao_social_tomador')),
    destinatarioCnpj: str(doJson(dx, 'cnpj_tomador')),
    valorTotal: num(doJson(dx, 'valor_total')),
    dataEmissao: dataIso(doJson(dx, 'data_emissao')),
  };
}

/**
 * A tabela tem `erro_mensagem` e `mensagem_erro`: a migration A7 renomeia uma
 * na outra quando so existe a antiga, e em producao as duas coexistem. A tela
 * mostra a que estiver preenchida em vez de escolher uma e silenciar a outra.
 */
export function mensagemDeErro(nf: NotaFiscalOCR): string | null {
  return nf.mensagem_erro?.trim() || nf.erro_mensagem?.trim() || null;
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

export function itensDaNota(nf: NotaFiscalOCR): ItemNF[] {
  return normalizarItens(asRecord(nf.dados_extraidos).itens);
}

export interface ImpostoNF {
  nome: string;
  valor: number;
}

/**
 * Impostos de `dados_extraidos.impostos`. Os quatro com campo no formulario vem
 * primeiro, na ordem fixa; o que o extrator trouxer a mais (ISS, CSLL, ...)
 * aparece depois, sem duplicar quem ja saiu.
 */
export function impostosNota(nf: NotaFiscalOCR): ImpostoNF[] {
  const bruto = asRecord(asRecord(nf.dados_extraidos).impostos);
  const porNome = new Map<string, number>();
  for (const [k, v] of Object.entries(bruto)) {
    const valor = num(v);
    const nome = k.toUpperCase();
    if (valor != null && !porNome.has(nome)) porNome.set(nome, valor);
  }
  const lista: ImpostoNF[] = [];
  for (const nome of IMPOSTOS_PRINCIPAIS) {
    const valor = porNome.get(nome);
    if (valor != null) {
      lista.push({ nome, valor });
      porNome.delete(nome);
    }
  }
  for (const [nome, valor] of porNome) lista.push({ nome, valor });
  return lista;
}

/** So links http(s) viram ancora; `inline:nome` e vazio nao sao arquivos acessiveis. */
export function arquivoLink(nf: NotaFiscalOCR): string | null {
  const url = nf.arquivo_url?.trim();
  return url && /^https?:\/\//i.test(url) ? url : null;
}

// ---- Formulario de correcao ----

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

/** Campos do formulario ja validados e normalizados. */
export type ValoresNF = z.output<typeof notaFiscalOCRSchema>;

/** Chave canonica de `dados_extraidos` para cada campo de texto/valor unico. */
const CHAVE_DO_CAMPO: Record<string, string> = {
  numero: 'numero_nf',
  serie: 'serie',
  chave_acesso: 'chave_acesso',
  nome_emitente: 'razao_social_emissor',
  cnpj_emitente: 'cnpj_emissor',
  nome_destinatario: 'razao_social_tomador',
  cnpj_destinatario: 'cnpj_tomador',
  data_emissao: 'data_emissao',
  valor_total: 'valor_total',
};

/** Imposto de `dados_extraidos.impostos` para cada campo de valor de imposto. */
const IMPOSTO_DO_CAMPO: Record<string, string> = {
  valor_icms: 'icms',
  valor_pis: 'pis',
  valor_cofins: 'cofins',
  valor_ipi: 'ipi',
};

/**
 * Payload do UPDATE. Nao ha mais coluna por campo: a correcao e uma mesclagem
 * em `dados_extraidos`, preservando o que o formulario nao edita (descricao,
 * cfop, itens, impostos extras).
 *
 * A mesclagem e feita a partir da linha que a tela carregou, nao no banco, e
 * por isso duas pessoas corrigindo a MESMA nota ao mesmo tempo podem sobrepor
 * uma a outra. PostgREST nao sabe mesclar jsonb; fechar essa janela exige uma
 * RPC com `jsonb_merge` e e DDL em producao (AGENTS.md §6.6, acao do dono).
 */
export interface AtualizacaoNF {
  // `Record<string, Json>` e nao `Json`: a coluna e `NonNullable<Json>`, logo o
  // payload nunca pode ser null.
  dados_extraidos: Record<string, Json>;
}

export function atualizacaoDaNota(nf: NotaFiscalOCR, valores: ValoresNF): AtualizacaoNF {
  const dx = objetoLimpo(nf.dados_extraidos);

  for (const [campo, chave] of Object.entries(CHAVE_DO_CAMPO)) {
    const valor = valores[campo as keyof ValoresNF];
    // O alias legado sai sempre: mantido, voltaria a vencer a chave canonica
    // quando a correcao apaga o campo.
    for (const alias of ALIASES[chave] ?? []) delete dx[alias];
    if (valor == null) delete dx[chave];
    else dx[chave] = valor;
  }

  const impostos = objetoLimpo(dx.impostos);
  for (const [campo, imposto] of Object.entries(IMPOSTO_DO_CAMPO)) {
    // Apaga qualquer grafia do imposto (icms/ICMS/Icms): o leitor trata todas
    // como o mesmo, e sobrar uma faria o valor apagado reaparecer.
    for (const k of Object.keys(impostos)) {
      if (k.toUpperCase() === imposto.toUpperCase()) delete impostos[k];
    }
    const valor = valores[campo as keyof ValoresNF];
    if (valor != null) impostos[imposto] = valor;
  }
  if (Object.keys(impostos).length > 0) dx.impostos = impostos;
  else delete dx.impostos;

  return { dados_extraidos: dx };
}

const fmtValor = (v: number | null): string => (v == null ? '' : String(v).replace('.', ','));

export function formDaNota(nf: NotaFiscalOCR): FormNF {
  const r = resumoNota(nf);
  const imp = new Map(impostosNota(nf).map((i) => [i.nome, i.valor]));
  return {
    numero: r.numero ?? '',
    serie: r.serie ?? '',
    chave_acesso: r.chaveAcesso ?? '',
    nome_emitente: r.emitenteNome ?? '',
    cnpj_emitente: r.emitenteCnpj ?? '',
    nome_destinatario: r.destinatarioNome ?? '',
    cnpj_destinatario: r.destinatarioCnpj ?? '',
    data_emissao: r.dataEmissao ?? '',
    valor_total: fmtValor(r.valorTotal),
    valor_icms: fmtValor(imp.get('ICMS') ?? null),
    valor_pis: fmtValor(imp.get('PIS') ?? null),
    valor_cofins: fmtValor(imp.get('COFINS') ?? null),
    valor_ipi: fmtValor(imp.get('IPI') ?? null),
  };
}

export type ResultadoForm =
  | { ok: true; dados: ValoresNF }
  | { ok: false; erros: Partial<Record<CampoNF, string>> };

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
