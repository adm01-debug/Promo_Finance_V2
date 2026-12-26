/**
 * Política de arredondamento RT — ABNT NBR 5891 / NT 2025.002 v1.51+
 *
 * Regras:
 * - Base de cálculo: 2 casas decimais
 * - Alíquota efetiva: 4 casas decimais
 * - Resultado tributário: 2 casas decimais (uma única operação)
 * - Empate (x.5): arredonda para o par mais próximo (banker's rounding)
 */

/**
 * Arredonda para N casas decimais com banker's rounding (ABNT NBR 5891).
 *
 * Arredonda uma única vez: o valor é levado à casa-alvo e só o ruído binário
 * (além da 6ª casa) é descartado antes de decidir. Arredondar primeiro para
 * uma casa a mais transformava 0,1249 em 0,125 e criava empate inexistente.
 *
 * Exemplo: 5792.945 × 100 = 579294.5; empate; 579294 é par → 5792.94 ✓
 */
export function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  const escalado = Number((Math.abs(valor) * fator).toFixed(6));
  const inteiro = Math.floor(escalado);
  const empate = Math.abs(escalado - inteiro - 0.5) < 1e-6;
  const arredondado = empate ? (inteiro % 2 === 0 ? inteiro : inteiro + 1) : Math.round(escalado);
  return (Math.sign(valor) * arredondado) / fator || 0;
}

/** Arredonda base de cálculo: 2 casas decimais */
export const arredondarBase = (v: number): number => arredondar(v, 2);

/** Arredonda alíquota efetiva: 4 casas decimais */
export const arredondarAliquota = (v: number): number => arredondar(v, 4);

/**
 * Calcula tributo com arredondamento oficial:
 * round2( round2(base) × round4(aliquota/100) )
 *
 * Uso: calcularComArredondamento(valorBase, 0.9) → CBS 2026
 */
export function calcularComArredondamento(base: number, aliquotaPercentual: number): number {
  const baseRound = arredondarBase(base);
  const aliqDecimal = arredondarAliquota(aliquotaPercentual / 100);
  return arredondar(baseRound * aliqDecimal, 2);
}
