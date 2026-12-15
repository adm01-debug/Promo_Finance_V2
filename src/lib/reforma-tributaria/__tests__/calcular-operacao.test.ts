/**
 * FIS-34: `useOperacoesTributaveis` tratava as alíquotas do cronograma
 * (percentual sobre a base) como fração decimal. O cálculo agora é uma função
 * pura; sem a conversão `percentual / 100` a CBS saía 0,9× a base e o ICMS
 * 100× a base.
 */
import { describe, it, expect } from 'vitest';
import {
  calcularOperacaoTributavel,
  obterAliquotasPercentuaisAno,
} from '../calcular-operacao';

describe('calcularOperacaoTributavel — percentual nunca vira fator direto', () => {
  it('2026, base 1.000: CBS 0,9% = R$ 9 e IBS 0,1% = R$ 1 (não 900/100)', () => {
    const c = calcularOperacaoTributavel({ baseCalculo: 1000, ano: 2026 });
    expect(c.cbs_aliquota).toBeCloseTo(0.009, 6);
    expect(c.cbs_valor).toBeCloseTo(9, 2);
    expect(c.ibs_aliquota).toBeCloseTo(0.001, 6);
    expect(c.ibs_valor).toBeCloseTo(1, 2);
  });

  it('2026: residual cheio só com a alíquota antiga informada — ICMS 18% = R$ 180, nunca 100× a base', () => {
    const semTaxa = calcularOperacaoTributavel({ baseCalculo: 1000, ano: 2026 });
    expect(semTaxa.icms_valor).toBe(0);

    const comTaxa = calcularOperacaoTributavel({
      baseCalculo: 1000,
      ano: 2026,
      taxasResiduais: { icms: 18, pis: 1.65, cofins: 7.6 },
    });
    expect(comTaxa.icms_aliquota).toBeCloseTo(0.18, 6);
    expect(comTaxa.icms_valor).toBeCloseTo(180, 2);
    expect(comTaxa.pis_valor).toBeCloseTo(16.5, 2);
    expect(comTaxa.cofins_valor).toBeCloseTo(76, 2);
  });

  it('2027: PIS/COFINS zerados pelo cronograma mesmo com alíquota antiga informada', () => {
    const c = calcularOperacaoTributavel({
      baseCalculo: 1000,
      ano: 2027,
      taxasResiduais: { pis: 1.65, cofins: 7.6, icms: 18 },
    });
    expect(c.pis_valor).toBe(0);
    expect(c.cofins_valor).toBe(0);
    expect(c.icms_valor).toBeCloseTo(180, 2);
  });

  it('ano fora do cronograma não inventa alíquota: pré-2026 sem CBS/IBS, pós-2033 mantém o pleno', () => {
    const pre = calcularOperacaoTributavel({ baseCalculo: 1000, ano: 2025, taxasResiduais: { icms: 18 } });
    expect(pre.cbs_valor).toBe(0);
    expect(pre.ibs_valor).toBe(0);
    expect(pre.icms_valor).toBeCloseTo(180, 2);

    const pos = obterAliquotasPercentuaisAno(2040);
    expect(pos.cbs).toBeGreaterThan(0);
    expect(pos.icms).toBe(0);
    const pleno = calcularOperacaoTributavel({ baseCalculo: 1000, ano: 2040, taxasResiduais: { icms: 18 } });
    expect(pleno.cbs_valor).toBeCloseTo(1000 * (pos.cbs / 100), 2);
    expect(pleno.icms_valor).toBe(0);
  });

  it('isento zera tudo; regime especial reduz só CBS/IBS; split payment soma CBS+IBS+IS', () => {
    const isento = calcularOperacaoTributavel({
      baseCalculo: 1000,
      ano: 2026,
      isento: true,
      taxasResiduais: { icms: 18 },
      splitPayment: true,
    });
    expect(isento.cbs_valor).toBe(0);
    expect(isento.icms_valor).toBe(0);
    expect(isento.split_payment_valor).toBe(0);

    const regime = calcularOperacaoTributavel({
      baseCalculo: 1000,
      ano: 2026,
      reducaoRegime: { cbs: 0.6, ibs: 0 },
      taxasResiduais: { icms: 18 },
    });
    expect(regime.cbs_valor).toBeCloseTo(9 * 0.4, 2);
    expect(regime.icms_valor).toBeCloseTo(180, 2);
    expect(regime.reducao_aliquota).toBeCloseTo(0.6, 6);

    const split = calcularOperacaoTributavel({
      baseCalculo: 1000,
      ano: 2026,
      isAliquotaPercentual: 25,
      splitPayment: true,
    });
    expect(split.is_valor).toBeCloseTo(250, 2);
    expect(split.split_payment).toBe(true);
    expect(split.split_payment_valor).toBeCloseTo(9 + 1 + 250, 2);
  });
});
