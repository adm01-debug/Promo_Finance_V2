import { parseCurrency } from '@/lib/currency';

/** Meio centavo: absorve o arredondamento binário de `numeric` vindo como float. */
const TOLERANCIA = 0.005;

/**
 * Converte o texto do filtro "Valor" em faixa para `gte/lte`.
 * Aceita o formato BR ("1.234,56", "R$ 1.234,56") e, como fallback, ponto
 * decimal ("1234.56"). Texto que não é valor devolve `null` (sem filtro).
 * Antes, `parseFloat('1.234,56'.replace(',', '.'))` dava 1.234 e a igualdade
 * exata em float não achava o bloqueio de R$ 1.234,56.
 */
export function faixaDoFiltroValor(texto: string): { min: number; max: number } | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  const br = parseCurrency(limpo);
  const valor = Number.isFinite(br) ? br : Number(limpo);
  if (!Number.isFinite(valor)) return null;
  return { min: valor - TOLERANCIA, max: valor + TOLERANCIA };
}
