import { describe, expect, it } from 'vitest';
import { codigoCompe } from '../codigo-compe';

describe('codigoCompe', () => {
  it.each([
    ['Banco do Brasil', '001'],
    ['Santander', '033'],
    ['Inter', '077'],
    ['Caixa', '104'],
    ['Bradesco', '237'],
    ['Nubank', '260'],
    ['C6 Bank', '336'],
    ['Itaú', '341'],
  ])('%s → %s', (nome, codigo) => {
    expect(codigoCompe(nome)).toBe(codigo);
  });

  it('banco desconhecido não vira "000"', () => {
    expect(codigoCompe('Banco Fantasma')).toBeNull();
  });
});
