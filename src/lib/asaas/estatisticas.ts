/**
 * Regras puras das estatísticas e da exportação de auditoria do Asaas.
 *
 * `get_asaas_payment_stats(p_empresa_id)` devolve um `jsonb` solto; aqui ele vira
 * um objeto tipado (sem confiar no formato) e dele saem as taxas exibidas nos
 * cards. O nome do arquivo do CSV de `export_asaas_audit_csv` também nasce aqui.
 */

export interface EstatisticasCobrancas {
  totalPagamentos: number;
  totalPago: number;
  totalPendente: number;
  totalVencido: number;
  totalCancelado: number;
  totalReembolsado: number;
  valorLiquidoRecebido: number;
  qtdPago: number;
  qtdPendente: number;
  qtdVencido: number;
  qtdCancelado: number;
  ticketMedioPago: number;
  /** Data (AAAA-MM-DD) da cobrança pendente mais próxima de vencer. */
  proximoVencimento: string | null;
  /** Data (AAAA-MM-DD) do último recebimento. */
  ultimoRecebimento: string | null;
  geradoEm: string | null;
}

export interface TaxasCobrancas {
  /** Cobranças consideradas na taxa: todas menos as canceladas/excluídas. */
  baseCobrancas: number;
  /** Pagas ÷ base, em %, por quantidade. */
  taxaPagamento: number;
  /** Vencidas ÷ base, em %, por quantidade. */
  taxaInadimplencia: number;
  /** Pago ÷ (pago + pendente + vencido), em %, por valor. */
  taxaPagamentoValor: number;
  /** Valor retido em tarifas: bruto pago − líquido recebido (nunca negativo). */
  tarifasRetidas: number;
}

/** Número finito ou 0: o `jsonb` pode trazer `null` ou texto numérico. */
function numero(valor: unknown): number {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function textoOuNulo(valor: unknown): string | null {
  return typeof valor === 'string' && valor !== '' ? valor : null;
}

/** Converte o retorno bruto da RPC; `null` quando não é um objeto. */
export function parseEstatisticas(bruto: unknown): EstatisticasCobrancas | null {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return null;
  const r = bruto as Record<string, unknown>;
  return {
    totalPagamentos: numero(r.total_pagamentos),
    totalPago: numero(r.total_pago),
    totalPendente: numero(r.total_pendente),
    totalVencido: numero(r.total_vencido),
    totalCancelado: numero(r.total_cancelado),
    totalReembolsado: numero(r.total_reembolsado),
    valorLiquidoRecebido: numero(r.valor_liquido_recebido),
    qtdPago: numero(r.qtd_pago),
    qtdPendente: numero(r.qtd_pendente),
    qtdVencido: numero(r.qtd_vencido),
    qtdCancelado: numero(r.qtd_cancelado),
    ticketMedioPago: numero(r.ticket_medio_pago),
    proximoVencimento: textoOuNulo(r.proximo_vencimento),
    ultimoRecebimento: textoOuNulo(r.ultimo_recebimento),
    geradoEm: textoOuNulo(r.gerado_em),
  };
}

function percentual(parte: number, base: number): number {
  if (base <= 0) return 0;
  return Math.round((parte / base) * 1000) / 10;
}

export function calcularTaxas(e: EstatisticasCobrancas): TaxasCobrancas {
  const baseCobrancas = Math.max(0, e.totalPagamentos - e.qtdCancelado);
  const baseValor = e.totalPago + e.totalPendente + e.totalVencido;
  return {
    baseCobrancas,
    taxaPagamento: percentual(e.qtdPago, baseCobrancas),
    taxaInadimplencia: percentual(e.qtdVencido, baseCobrancas),
    taxaPagamentoValor: percentual(e.totalPago, baseValor),
    tarifasRetidas: Math.max(0, Math.round((e.totalPago - e.valorLiquidoRecebido) * 100) / 100),
  };
}

/** `66,7%` (pt-BR, uma casa, sem sinal). */
export function formatarPercentual(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')}%`;
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0');
}

/** AAAA-MM-DD no fuso local — é a data que o usuário vê no relógio. */
export function dataParaArquivo(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

/** Texto seguro para nome de arquivo: sem acento, minúsculo, hífens. */
export function slugEmpresa(nome: string | null | undefined): string {
  const slug = (nome ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug || 'empresa';
}

/** `auditoria-asaas_<empresa>_<AAAA-MM-DD>.csv` */
export function nomeArquivoAuditoria(nomeEmpresa: string | null | undefined, data: Date): string {
  return `auditoria-asaas_${slugEmpresa(nomeEmpresa)}_${dataParaArquivo(data)}.csv`;
}

/** BOM UTF-8 para o Excel abrir acentos corretamente; idempotente. */
export function prepararCsvParaDownload(csv: string): string {
  return csv.startsWith('\uFEFF') ? csv : `\uFEFF${csv}`;
}

/** O CSV da RPC sempre traz o cabeçalho; sem linhas de dados não há o que baixar. */
export function csvTemLinhas(csv: string): boolean {
  return csv.split('\n').filter((l) => l.trim() !== '').length > 1;
}

// ---------------------------------------------------------------- trilha

export const TAMANHO_PAGINA_AUDITORIA = 25;

export interface FiltrosAuditoria {
  /** Trecho da ação (ex.: "sincron"); vazio = todas. */
  acao: string;
  /** Status novo da cobrança; vazio = todos. */
  statusNovo: string;
  /** AAAA-MM-DD (inclusivo); vazio = sem limite. */
  de: string;
  /** AAAA-MM-DD (inclusivo); vazio = sem limite. */
  ate: string;
}

export const FILTROS_AUDITORIA_VAZIOS: FiltrosAuditoria = {
  acao: '',
  statusNovo: '',
  de: '',
  ate: '',
};

/** Faixa `[from, to]` (inclusiva) para `.range()` do PostgREST; página começa em 1. */
export function faixaDaPagina(
  pagina: number,
  tamanho = TAMANHO_PAGINA_AUDITORIA
): [number, number] {
  const p = Math.max(1, Math.floor(pagina));
  const from = (p - 1) * tamanho;
  return [from, from + tamanho - 1];
}

export function totalDePaginas(total: number, tamanho = TAMANHO_PAGINA_AUDITORIA): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / tamanho));
}

/** Limites ISO do período (dia local inteiro); `null` onde não há filtro ou a data é inválida. */
export function limitesDoPeriodo(
  de: string,
  ate: string
): { inicio: string | null; fim: string | null } {
  const converte = (d: string, hora: string): string | null => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    const dt = new Date(`${d}T${hora}`);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  };
  return { inicio: converte(de, '00:00:00.000'), fim: converte(ate, '23:59:59.999') };
}

/** Escapa `%`, `_` e `\` para uso seguro em `ilike`. */
export function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function periodoValido(de: string, ate: string): boolean {
  const { inicio, fim } = limitesDoPeriodo(de, ate);
  return !inicio || !fim || inicio <= fim;
}
