// Compara o IBS/CBS destacado na nota com o esperado para o ano.
//
// A conciliacao comparava `valor_icms` com o CBS+IBS esperado: sao tributos
// diferentes (o ICMS e o regime antigo, em transicao), entao toda nota saia
// divergente e os erros reais ficavam escondidos. O que se compara aqui e o que
// a nota realmente destacou de IBS/CBS (`v_cbs`, `v_ibs`) sobre a base do grupo
// (`v_bc_ibscbs`), com tolerancia de R$ 1 para arredondamento.

export interface NotaParaConciliar {
  valor_total?: number | null;
  v_bc_ibscbs?: number | null;
  v_cbs?: number | null;
  v_ibs?: number | null;
}

/** Aliquota do ano em percentual (CBS cheia e IBS UF+Mun somadas). */
export interface AliquotaDoAno {
  cbs: number;
  ibs: number;
}

export interface DivergenciaDaNota {
  base: number;
  cbsEsperado: number;
  esperado: number;
  encontrado: number;
  diferenca: number;
  gravidade: 'alta' | 'media';
}

const TOLERANCIA_PADRAO = 1;

/**
 * Devolve `null` quando a nota esta conciliada **ou** quando ela nao destaca
 * IBS/CBS (emitida antes da reforma, sem grupo IBS/CBS, ou ainda nao preenchida):
 * nota sem destaque nao e divergencia — e ausencia de dado.
 */
export function conciliarTributosDaNota(
  nota: NotaParaConciliar,
  aliquota: AliquotaDoAno,
  tolerancia: number = TOLERANCIA_PADRAO
): DivergenciaDaNota | null {
  const cbsDestacado = nota.v_cbs ?? 0;
  const ibsDestacado = nota.v_ibs ?? 0;
  const baseDestacada = nota.v_bc_ibscbs ?? 0;

  if (baseDestacada <= 0 && cbsDestacado === 0 && ibsDestacado === 0) return null;

  const base = baseDestacada > 0 ? baseDestacada : (nota.valor_total ?? 0);
  const cbsEsperado = base * (aliquota.cbs / 100);
  const esperado = cbsEsperado + base * (aliquota.ibs / 100);
  const encontrado = cbsDestacado + ibsDestacado;
  const diferenca = encontrado - esperado;

  if (Math.abs(diferenca) <= tolerancia) return null;

  return {
    base,
    cbsEsperado,
    esperado,
    encontrado,
    diferenca,
    gravidade: Math.abs(diferenca) > 100 ? 'alta' : 'media',
  };
}
