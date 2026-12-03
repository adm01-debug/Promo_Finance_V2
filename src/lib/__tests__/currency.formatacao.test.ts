import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatCurrencyRange,
  parseCurrency,
  centsToValue,
  valueToCents,
  calculatePercentage,
  getPercentage,
  calculateDiscount,
  calculateTax,
  roundCurrency,
  isValidCurrencyAmount,
  getCurrencyInfo,
  getAllCurrencies,
  currencyEquals,
  compareCurrency,
  type CurrencyCode,
} from '../currency';

const TODAS: CurrencyCode[] = ['BRL', 'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'ARS', 'CLP'];

describe('formatCurrency — separadores por moeda', () => {
  it('BRL usa ponto de milhar e vírgula decimal, com símbolo', () => {
    expect(formatCurrency(1234.56)).toBe('R$ 1.234,56');
    expect(formatCurrency(1234567.89)).toBe('R$ 1.234.567,89');
    expect(formatCurrency(0)).toBe('R$ 0,00');
  });

  it('USD e GBP invertem os separadores', () => {
    expect(formatCurrency(1234.56, 'USD')).toBe('$ 1,234.56');
    expect(formatCurrency(1234.56, 'GBP')).toBe('£ 1,234.56');
  });

  it('EUR e ARS seguem o padrão latino', () => {
    expect(formatCurrency(1234.56, 'EUR')).toBe('€ 1.234,56');
    expect(formatCurrency(1234.56, 'ARS')).toBe('$ 1.234,56');
  });

  it('moedas sem centavos não ganham parte decimal', () => {
    expect(formatCurrency(1234.56, 'JPY')).toBe('¥ 1,235');
    expect(formatCurrency(1234.56, 'CLP')).toBe('$ 1.235');
  });

  it('negativo leva o sinal antes do símbolo', () => {
    expect(formatCurrency(-1234.56)).toBe('-R$ 1.234,56');
    expect(formatCurrency(-1234.56, 'USD')).toBe('-$ 1,234.56');
    expect(formatCurrency(-0.004)).toBe('-R$ 0,00');
  });

  it('showSymbol:false devolve só o número; showCode acrescenta o código', () => {
    expect(formatCurrency(1234.56, 'BRL', { showSymbol: false })).toBe('1.234,56');
    expect(formatCurrency(1234.56, 'BRL', { showSymbol: false, showCode: true })).toBe(
      '1.234,56 BRL'
    );
    // showCode é ignorado quando o símbolo está ligado
    expect(formatCurrency(1234.56, 'BRL', { showCode: true })).toBe('R$ 1.234,56');
  });

  it('arredonda para as casas da moeda', () => {
    expect(formatCurrency(1.005)).toBe('R$ 1,00');
    expect(formatCurrency(1.006)).toBe('R$ 1,01');
    expect(formatCurrency(0.5, 'JPY')).toBe('¥ 1');
  });
});

describe('formatCurrency — notação compacta', () => {
  it('abrevia milhar, milhão e bilhão', () => {
    expect(formatCurrency(1500, 'BRL', { compact: true })).toBe('R$ 1,5K');
    expect(formatCurrency(2_500_000, 'BRL', { compact: true })).toBe('R$ 2,5M');
    expect(formatCurrency(3_200_000_000, 'BRL', { compact: true })).toBe('R$ 3,2B');
  });

  it('usa o separador decimal da moeda na forma compacta', () => {
    expect(formatCurrency(1500, 'USD', { compact: true })).toBe('$ 1.5K');
  });

  it('abaixo de mil não abrevia, mesmo com compact', () => {
    expect(formatCurrency(999, 'BRL', { compact: true })).toBe('R$ 999,00');
    expect(formatCurrency(-999, 'BRL', { compact: true })).toBe('-R$ 999,00');
  });

  it('negativo compacto mantém o sinal antes do símbolo', () => {
    expect(formatCurrency(-1500, 'BRL', { compact: true })).toBe('-R$ 1,5K');
  });

  it('compact sem símbolo omite o símbolo', () => {
    expect(formatCurrency(1500, 'BRL', { compact: true, showSymbol: false })).toBe('1,5K');
  });

  it('o limite de mil é inclusivo', () => {
    expect(formatCurrency(1000, 'BRL', { compact: true })).toBe('R$ 1,0K');
    expect(formatCurrency(1_000_000, 'BRL', { compact: true })).toBe('R$ 1,0M');
    expect(formatCurrency(1_000_000_000, 'BRL', { compact: true })).toBe('R$ 1,0B');
  });
});

describe('formatCurrencyRange', () => {
  it('põe o símbolo uma vez e separa com hífen', () => {
    expect(formatCurrencyRange(100, 2000)).toBe('R$ 100,00 - 2.000,00');
    expect(formatCurrencyRange(1, 2, 'USD')).toBe('$ 1.00 - 2.00');
  });

  it('aceita faixa invertida e negativa sem reordenar', () => {
    expect(formatCurrencyRange(2000, 100)).toBe('R$ 2.000,00 - 100,00');
    expect(formatCurrencyRange(-50, 50)).toBe('R$ -50,00 - 50,00');
  });
});

describe('centsToValue e valueToCents', () => {
  it('convertem nos dois sentidos para BRL', () => {
    expect(valueToCents(12.34)).toBe(1234);
    expect(centsToValue(1234)).toBe(12.34);
  });

  it('respeitam moedas sem centavos', () => {
    expect(valueToCents(1234, 'JPY')).toBe(1234);
    expect(centsToValue(1234, 'JPY')).toBe(1234);
  });

  it('são inversas para uma amostra de valores', () => {
    for (const v of [0, 0.01, 1, 99.99, 1234.56, -7.5]) {
      expect(centsToValue(valueToCents(v))).toBeCloseTo(v, 2);
    }
  });
});

describe('percentuais, desconto e imposto', () => {
  it('calculatePercentage aplica o percentual sobre o valor', () => {
    expect(calculatePercentage(200, 10)).toBe(20);
    expect(calculatePercentage(200, 0)).toBe(0);
    expect(calculatePercentage(200, -10)).toBe(-20);
  });

  it('getPercentage devolve a fração em pontos percentuais e protege divisão por zero', () => {
    expect(getPercentage(25, 200)).toBe(12.5);
    expect(getPercentage(0, 200)).toBe(0);
    expect(getPercentage(5, 0)).toBe(0);
  });

  it('calculateDiscount devolve o abatimento e o preço final', () => {
    expect(calculateDiscount(200, 10)).toEqual({ discountAmount: 20, finalPrice: 180 });
    expect(calculateDiscount(200, 0)).toEqual({ discountAmount: 0, finalPrice: 200 });
    expect(calculateDiscount(200, 100)).toEqual({ discountAmount: 200, finalPrice: 0 });
  });

  it('calculateTax por fora soma o imposto ao total', () => {
    const r = calculateTax(1000, 10);
    expect(r.baseValue).toBe(1000);
    expect(r.taxAmount).toBe(100);
    expect(r.total).toBe(1100);
  });

  it('calculateTax por dentro extrai a base do total informado', () => {
    const r = calculateTax(1100, 10, true);
    expect(r.total).toBe(1100);
    expect(r.baseValue).toBeCloseTo(1000, 6);
    expect(r.taxAmount).toBeCloseTo(100, 6);
  });

  it('imposto zero não muda nada em nenhum dos dois modos', () => {
    expect(calculateTax(500, 0)).toEqual({ taxAmount: 0, baseValue: 500, total: 500 });
    const dentro = calculateTax(500, 0, true);
    expect(dentro.baseValue).toBe(500);
    expect(dentro.taxAmount).toBe(0);
  });
});

describe('roundCurrency', () => {
  it('arredonda nas casas da moeda', () => {
    expect(roundCurrency(1.006)).toBe(1.01);
    expect(roundCurrency(1.004)).toBe(1);
    // Meias unidades decimais não existem exatas em IEEE-754: 1.005 * 100 dá
    // 100.49999999999999 e 1.015 * 100 dá 101.49999999999999, então as duas
    // DESCEM. Documentado aqui para que uma troca de estratégia de
    // arredondamento (toFixed, Number.EPSILON) não passe sem ser notada.
    expect(roundCurrency(1.005)).toBe(1);
    expect(roundCurrency(1.015)).toBe(1.01);
    expect(roundCurrency(1.5, 'JPY')).toBe(2);
    expect(roundCurrency(1.4, 'CLP')).toBe(1);
  });

  it('é idempotente', () => {
    const v = roundCurrency(10.567);
    expect(roundCurrency(v)).toBe(v);
  });
});

describe('isValidCurrencyAmount', () => {
  it('aceita número finito, inclusive zero e negativo', () => {
    expect(isValidCurrencyAmount(0)).toBe(true);
    expect(isValidCurrencyAmount(-10.5)).toBe(true);
  });

  it('recusa NaN, infinito e qualquer outro tipo', () => {
    expect(isValidCurrencyAmount(Number.NaN)).toBe(false);
    expect(isValidCurrencyAmount(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidCurrencyAmount(Number.NEGATIVE_INFINITY)).toBe(false);
    expect(isValidCurrencyAmount('10')).toBe(false);
    expect(isValidCurrencyAmount(null)).toBe(false);
    expect(isValidCurrencyAmount(undefined)).toBe(false);
    expect(isValidCurrencyAmount({})).toBe(false);
  });
});

describe('getCurrencyInfo e getAllCurrencies', () => {
  it('descreve cada moeda suportada', () => {
    for (const c of TODAS) {
      const info = getCurrencyInfo(c)!;
      expect(info.code).toBe(c);
      expect(info.symbol.length).toBeGreaterThan(0);
      expect(info.name.length).toBeGreaterThan(0);
      expect([0, 2]).toContain(info.decimalPlaces);
      expect(info.thousandSeparator).not.toBe(info.decimalSeparator);
    }
  });

  it('getAllCurrencies lista exatamente as oito', () => {
    const todas = getAllCurrencies();
    expect(todas).toHaveLength(8);
    expect(todas.map((c) => c.code).sort()).toEqual([...TODAS].sort());
  });

  it('código fora do domínio devolve undefined', () => {
    expect(getCurrencyInfo('XYZ' as CurrencyCode)).toBeUndefined();
  });
});

describe('currencyEquals e compareCurrency', () => {
  it('ignora diferença abaixo do centavo', () => {
    expect(currencyEquals(10.001, 10)).toBe(true);
    expect(currencyEquals(10.01, 10)).toBe(false);
  });

  it('compara respeitando as casas da moeda', () => {
    expect(compareCurrency(1, 2)).toBe(-1);
    expect(compareCurrency(2, 1)).toBe(1);
    expect(compareCurrency(1, 1)).toBe(0);
    // em JPY não há centavos: 1,4 e 1 são o mesmo valor
    expect(compareCurrency(1.4, 1, 'JPY')).toBe(0);
  });
});

describe('parseCurrency — ida e volta com formatCurrency', () => {
  it('recupera o valor formatado em cada moeda com centavos', () => {
    for (const c of ['BRL', 'USD', 'EUR', 'GBP', 'CNY', 'ARS'] as CurrencyCode[]) {
      const formatado = formatCurrency(1234.56, c);
      expect(parseCurrency(formatado, c)).toBeCloseTo(1234.56, 2);
    }
  });

  it('recupera o valor em moedas sem centavos', () => {
    expect(parseCurrency(formatCurrency(1234, 'JPY'), 'JPY')).toBe(1234);
    expect(parseCurrency(formatCurrency(1234, 'CLP'), 'CLP')).toBe(1234);
  });

  it('recupera negativo', () => {
    expect(parseCurrency(formatCurrency(-1234.56), 'BRL')).toBeCloseTo(-1234.56, 2);
  });
});
