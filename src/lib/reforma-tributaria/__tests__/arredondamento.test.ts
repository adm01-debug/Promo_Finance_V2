import { describe, expect, it } from 'vitest';
import { arredondar } from '../arredondamento';

describe('arredondar (ABNT NBR 5891)', () => {
  it.each([
    [0.1249, 0.12],
    [2.6749, 2.67],
    [0.125, 0.12],
    [0.135, 0.14],
    [5792.945, 5792.94],
    [1.005, 1],
    [-0.1249, -0.12],
    [-0.135, -0.14],
  ])('%d vira %d', (valor, esperado) => {
    expect(arredondar(valor)).toBe(esperado);
  });

  it('não devolve zero negativo', () => {
    expect(Object.is(arredondar(-0.001), 0)).toBe(true);
  });

  it('nunca se afasta mais de meio centavo do valor', () => {
    for (let i = 0; i < 100_000; i++) {
      const valor = i * 0.0173;
      expect(Math.abs(arredondar(valor) - valor)).toBeLessThanOrEqual(0.005 + 1e-6);
    }
  });
});
