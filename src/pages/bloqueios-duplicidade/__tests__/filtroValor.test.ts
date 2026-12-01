import { describe, expect, it } from 'vitest';
import { faixaDoFiltroValor } from '../filtroValor';

describe('faixaDoFiltroValor (E-024)', () => {
  it('"1.234,56" vira faixa em torno de 1234.56 (não 1.234)', () => {
    const f = faixaDoFiltroValor('1.234,56');
    expect(f).not.toBeNull();
    expect(f!.min).toBeCloseTo(1234.555, 6);
    expect(f!.max).toBeCloseTo(1234.565, 6);
    // o valor gravado cai dentro da faixa mesmo com ruído de float
    expect(1234.56 >= f!.min && 1234.56 <= f!.max).toBe(true);
    expect(1234.57 <= f!.max).toBe(false);
  });

  it('aceita "R$ 1.234,56", "1234,56" e ponto decimal "1234.56"', () => {
    for (const texto of ['R$ 1.234,56', '1234,56', '1234.56']) {
      const f = faixaDoFiltroValor(texto);
      expect(f && (f.min + f.max) / 2).toBeCloseTo(1234.56, 6);
    }
  });

  it('texto vazio ou que não é valor não filtra', () => {
    expect(faixaDoFiltroValor('')).toBeNull();
    expect(faixaDoFiltroValor('   ')).toBeNull();
    expect(faixaDoFiltroValor('abc')).toBeNull();
  });
});
