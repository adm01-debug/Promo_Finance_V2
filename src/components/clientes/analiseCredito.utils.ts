import { parseCurrency } from '@/lib/currency';

export const formatBRL = (v: number | null | undefined) =>
  typeof v === 'number' ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

export const formatData = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR') : '—';

export const formatPercentual = (v: number) =>
  `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

/** Valor em pt-BR ("1.500,00") ou plano ("1500.5"); null quando vazio/inválido. */
export function parseValorBRL(texto: string): number | null {
  if (!texto.trim()) return null;
  // Parser único do sistema: recusa separador ambíguo ("1,500.00") em vez de
  // gravar um limite mil vezes menor.
  const n = parseCurrency(texto, 'BRL');
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Sinal: o Financeiro escolhe um destes, caso a caso (decisão do dono, 14/12/2026). */
export const PERCENTUAIS_SINAL = [30, 50, 100] as const;
