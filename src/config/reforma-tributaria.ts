/**
 * src/config/reforma-tributaria.ts — parâmetros de referência da Reforma
 * Tributária.
 *
 * `REF_CBS_2027`: 10,5%, fixada para 2027 pela Resolução do Senado nº 61/2026
 * (art. 1º) e confirmada pelo Ato Conjunto RFB/CGIBS nº 29/2026 (art. 2º). De
 * 2028 em diante o valor ainda será fixado ano a ano; até lá, repete o de 2027
 * como estimativa. Ver docs/receitafederal/FONTES_NORMATIVAS.md.
 *
 * `REF_IBS`: não há fonte oficial única confirmada nesta sessão (ver
 * discrepância registrada em docs/receitafederal/FONTES_NORMATIVAS.md).
 * Mantido como estimativa herdada até a Resolução do Senado publicar o
 * valor.
 *
 * Ambos são sobrescrevíveis por env para re-simular sem mudar o código
 * (ADR-003).
 */

import { env } from '@/config/env';

function overrideNumerico(valor: string | undefined, padrao: number): number {
  if (!valor) return padrao;
  const parsed = Number(valor);
  return Number.isFinite(parsed) ? parsed : padrao;
}

/** % CBS de referência — origem: lei em 2027; estimativa de 2028 em diante. */
export const REF_CBS_2027 = overrideNumerico(env.RT_REF_CBS, 10.5);

/** % IBS plena em 2033 (soma UF+Mun) — origem: simulado, sem fonte confirmada. */
export const REF_IBS = overrideNumerico(env.RT_REF_IBS, 17.7);
