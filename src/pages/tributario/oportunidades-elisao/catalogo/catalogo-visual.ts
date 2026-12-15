import { RISCO_BADGE } from '../constants';
import type { NivelRisco } from './catalogo-schema';

/** Reaproveita as cores de risco da aba Análise (chaves em minúsculas). */
export const riscoBadgeClasse = (risco: NivelRisco): string =>
  RISCO_BADGE[risco.toLowerCase() as keyof typeof RISCO_BADGE];

export function formatarEconomia(fracao: number | null): string {
  return fracao === null
    ? '—'
    : `${(fracao * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}
