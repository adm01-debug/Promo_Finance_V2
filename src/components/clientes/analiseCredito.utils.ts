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

/** Percentual digitado ("30" ou "33,5"); null quando vazio ou fora de 0–100. */
export function parsePercentual(texto: string): number | null {
  const limpo = texto.trim().replace('%', '').trim();
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(limpo)) return null;
  const n = Number(limpo.replace(',', '.'));
  return n > 0 && n <= 100 ? n : null;
}
