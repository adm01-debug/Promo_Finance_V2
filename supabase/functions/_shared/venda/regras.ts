/**
 * Regras puras da venda aprovada → título a receber (ADR-0005).
 *
 * Sem Supabase e sem rede: o que quebra integração quase sempre é a conta do
 * dinheiro e a data de vencimento, não o HTTP. Testado em `regras_test.ts`.
 */

/** Dinheiro entra como número ou string; sai em reais com 2 casas. */
export function converterValor(bruto: unknown): number | null {
  if (bruto === null || bruto === undefined || bruto === '') return null;
  const n = typeof bruto === 'number' ? bruto : Number(String(bruto).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

/**
 * Escolhe o valor do título, em ordem de confiança:
 * líquido > total > quantidade × unitário. Zero é valor válido (brinde cortesia),
 * negativo nunca.
 */
export function valorDoTitulo(payload: {
  valor_liquido?: unknown;
  valor_total?: unknown;
  /** `total`: grafia do dispatcher do Champions (sales_outbox). */
  total?: unknown;
  quantidade?: unknown;
  valor_unitario?: unknown;
}): number {
  const liquido = converterValor(payload.valor_liquido);
  if (liquido !== null && liquido > 0) return liquido;

  const total = converterValor(payload.valor_total);
  if (total !== null && total > 0) return total;

  const totalChampions = converterValor(payload.total);
  if (totalChampions !== null && totalChampions > 0) return totalChampions;

  const qtd = Number(payload.quantidade ?? 0);
  const unitario = converterValor(payload.valor_unitario);
  if (Number.isFinite(qtd) && qtd > 0 && unitario !== null) {
    return Math.round(qtd * unitario * 100) / 100;
  }

  return 0;
}

/**
 * Data de vencimento em `YYYY-MM-DD`. Precedência: vencimento informado >
 * hoje + prazo_dias > hoje + 30 (padrão comercial quando nada vem).
 * Datas rodam em UTC para não deslocar um dia pelo fuso do servidor.
 */
export function dataVencimento(
  payload: { vencimento?: unknown; prazo_dias?: unknown },
  hoje: Date = new Date()
): string {
  const declarado = typeof payload.vencimento === 'string' ? payload.vencimento.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}/.test(declarado)) return declarado.slice(0, 10);

  const prazo = Number(payload.prazo_dias);
  const dias = Number.isInteger(prazo) && prazo >= 0 && prazo <= 3650 ? prazo : 30;

  const base = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate()));
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

/** Descrição do título como o Financeiro lê no extrato. */
/** Aceita `os_number|pedido_numero` e `empresa|cliente.nome` (PR #770). */
export function descricaoDoTitulo(payload: {
  os_number?: string | null;
  pedido_numero?: string | null;
  produto?: unknown;
  empresa?: string | null;
  cliente?: { nome?: string | null } | null;
}): string {
  const produto = typeof payload.produto === 'string' ? payload.produto.trim() : '';
  const numero = payload.os_number ?? payload.pedido_numero ?? '';
  const empresa = (payload.empresa ?? payload.cliente?.nome ?? '').trim();
  const base = numero ? `Pedido ${numero}` : 'Venda aprovada';
  const corpo = [base, produto || empresa].filter(Boolean).join(' — ');
  return corpo.slice(0, 255);
}

/** Chave de idempotência: o mesmo item de pedido nunca vira dois títulos. */
export function chaveIdempotencia(osId: string, event: string): string {
  return `venda:${osId}:${event}`;
}
