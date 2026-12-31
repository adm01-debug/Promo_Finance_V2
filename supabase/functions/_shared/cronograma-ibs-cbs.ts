/**
 * CBS e IBS (estadual + municipal) de cada ano da transição, em %.
 * Espelho de `src/lib/reforma-tributaria/cronograma-oficial.ts`; o teste
 * `cronograma-oficial.espelho-edge.test.ts` reprova se os dois divergirem.
 *
 * 2027: Resolução do Senado nº 61/2026 (10,5%) menos 0,1 ponto do art. 347 da
 * LC 214/2025. De 2028 em diante a CBS é estimativa, até nova resolução.
 */
export const CRONOGRAMA_IBS_CBS = [
  { ano: 2026, cbs: 0.9, ibs: 0.1 },
  { ano: 2027, cbs: 10.4, ibs: 0.1 },
  { ano: 2028, cbs: 10.4, ibs: 0.1 },
  { ano: 2029, cbs: 10.5, ibs: 1.77 },
  { ano: 2030, cbs: 10.5, ibs: 3.54 },
  { ano: 2031, cbs: 10.5, ibs: 5.31 },
  { ano: 2032, cbs: 10.5, ibs: 7.08 },
  { ano: 2033, cbs: 10.5, ibs: 17.7 },
];

export function aliquotasDoAno(ano: number): { cbs: number; ibs: number } {
  const linha = CRONOGRAMA_IBS_CBS.find((l) => l.ano === ano);
  if (!linha) throw new Error(`Sem alíquota de IBS/CBS para o ano ${ano}`);
  return { cbs: linha.cbs, ibs: linha.ibs };
}

/** "CBS 10,4% + IBS 0,1%"; de 2028 em diante com "~", porque é estimativa. */
export function textoAliquotas(ano: number): string {
  const { cbs, ibs } = aliquotasDoAno(ano);
  const pct = (n: number) => `${ano >= 2028 ? '~' : ''}${String(n).replace('.', ',')}%`;
  return `CBS ${pct(cbs)} + IBS ${pct(ibs)}`;
}
