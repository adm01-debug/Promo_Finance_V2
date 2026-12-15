/**
 * Cálculo dos tributos de uma operação (RCB/CBS/IBS/IS e residuais
 * ICMS/ISS/PIS/COFINS) — função pura, fora do hook, para poder ser testada.
 *
 * Todas as alíquotas do cronograma são **percentual sobre a base** (% da base),
 * não fração decimal: 0,9 = 0,9%, 100 = 100%. O fator aplicado à base é
 * `percentual / 100`. Multiplicar o percentual direto fazia a CBS sair 0,9× a
 * base e o ICMS 100× a base (FIS-34).
 */
import { obterLinhaCronograma } from '@/lib/reforma-tributaria/cronograma-oficial';

/** Alíquotas do ano, em percentual sobre a base (mesma unidade do cronograma). */
export interface AliquotasPercentuaisAno {
  cbs: number;
  ibs: number;
  icms: number;
  iss: number;
  pis: number;
  cofins: number;
}

/**
 * Tributos antigos (ICMS/ISS/PIS/COFINS) ainda devidos, informados pelo usuário
 * em percentual sobre a base (18 = 18%).
 *
 * O cronograma diz qual **fração** do tributo antigo ainda é devida
 * (`icmsResidual: 100` = "todo o ICMS continua devido"), não a alíquota
 * absoluta — essa depende da operação/UF. Sem a alíquota informada o residual
 * fica zero (não se inventa imposto).
 */
export interface TaxasResiduaisPercentuais {
  icms?: number;
  iss?: number;
  pis?: number;
  cofins?: number;
}

export interface CalculoOperacaoTributavelInput {
  baseCalculo: number;
  ano: number;
  isento?: boolean;
  /** Alíquota do IS em percentual (25 = 25%) — a lei não fixa por categoria. */
  isAliquotaPercentual?: number;
  /** Redução de regime especial já em fator (0,6 = redução de 60%). */
  reducaoRegime?: { cbs: number; ibs: number };
  taxasResiduais?: TaxasResiduaisPercentuais;
  gerarCredito?: boolean;
  splitPayment?: boolean;
}

export interface CalculoOperacaoTributavel {
  cbs_aliquota: number;
  cbs_valor: number;
  cbs_credito: number;
  ibs_aliquota: number;
  ibs_valor: number;
  ibs_credito: number;
  is_aliquota: number;
  is_valor: number;
  icms_aliquota: number;
  icms_valor: number;
  iss_aliquota: number;
  iss_valor: number;
  pis_aliquota: number;
  pis_valor: number;
  cofins_aliquota: number;
  cofins_valor: number;
  reducao_aliquota: number;
  split_payment: boolean;
  split_payment_valor: number;
}

/** Alíquotas do ano em percentual — usa a fonte única, com os fallbacks dela. */
export function obterAliquotasPercentuaisAno(ano: number): AliquotasPercentuaisAno {
  const linha = obterLinhaCronograma(ano);
  return {
    cbs: linha.cbs,
    ibs: linha.ibsUf + linha.ibsMun,
    icms: linha.icmsResidual,
    iss: linha.issResidual,
    pis: linha.pisResidual,
    cofins: linha.cofinsResidual,
  };
}

export function calcularOperacaoTributavel({
  baseCalculo,
  ano,
  isento = false,
  isAliquotaPercentual = 0,
  reducaoRegime = { cbs: 0, ibs: 0 },
  taxasResiduais = {},
  gerarCredito = false,
  splitPayment = false,
}: CalculoOperacaoTributavelInput): CalculoOperacaoTributavel {
  const aliquotas = obterAliquotasPercentuaisAno(ano);
  const zero: CalculoOperacaoTributavel = {
    cbs_aliquota: 0,
    cbs_valor: 0,
    cbs_credito: 0,
    ibs_aliquota: 0,
    ibs_valor: 0,
    ibs_credito: 0,
    is_aliquota: 0,
    is_valor: 0,
    icms_aliquota: 0,
    icms_valor: 0,
    iss_aliquota: 0,
    iss_valor: 0,
    pis_aliquota: 0,
    pis_valor: 0,
    cofins_aliquota: 0,
    cofins_valor: 0,
    reducao_aliquota: Math.max(reducaoRegime.cbs, reducaoRegime.ibs),
    split_payment: false,
    split_payment_valor: 0,
  };

  if (isento) {
    return zero;
  }

  // CBS/IBS: percentual do ano → fator, descontada a redução do regime.
  const cbs_aliquota = (aliquotas.cbs / 100) * (1 - reducaoRegime.cbs);
  const ibs_aliquota = (aliquotas.ibs / 100) * (1 - reducaoRegime.ibs);
  const cbs_valor = baseCalculo * cbs_aliquota;
  const ibs_valor = baseCalculo * ibs_aliquota;

  // IS: percentual informado pelo usuário.
  const is_aliquota = isAliquotaPercentual / 100;
  const is_valor = baseCalculo * is_aliquota;

  // Residuais: alíquota antiga informada × fração ainda devida no ano.
  const residual = (fraction: number, taxa?: number) =>
    ((taxa ?? 0) / 100) * (fraction / 100);

  const icms_aliquota = residual(aliquotas.icms, taxasResiduais.icms);
  const iss_aliquota = residual(aliquotas.iss, taxasResiduais.iss);
  const pis_aliquota = residual(aliquotas.pis, taxasResiduais.pis);
  const cofins_aliquota = residual(aliquotas.cofins, taxasResiduais.cofins);

  return {
    cbs_aliquota,
    cbs_valor,
    cbs_credito: gerarCredito ? cbs_valor : 0,
    ibs_aliquota,
    ibs_valor,
    ibs_credito: gerarCredito ? ibs_valor : 0,
    is_aliquota,
    is_valor,
    icms_aliquota,
    icms_valor: baseCalculo * icms_aliquota,
    iss_aliquota,
    iss_valor: baseCalculo * iss_aliquota,
    pis_aliquota,
    pis_valor: baseCalculo * pis_aliquota,
    cofins_aliquota,
    cofins_valor: baseCalculo * cofins_aliquota,
    reducao_aliquota: Math.max(reducaoRegime.cbs, reducaoRegime.ibs),
    split_payment: splitPayment,
    split_payment_valor: splitPayment ? cbs_valor + ibs_valor + is_valor : 0,
  };
}
