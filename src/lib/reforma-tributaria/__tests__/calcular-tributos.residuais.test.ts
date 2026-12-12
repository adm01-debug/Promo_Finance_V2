import { describe, it, expect } from 'vitest';
import { calcularTributosReforma } from '../calcular-tributos';
import type { DadosOperacao } from '../types';

const OPERACAO: DadosOperacao = {
  valorOperacao: 100_000,
  tipoOperacao: 'venda',
  ufOrigem: 'SP',
  ufDestino: 'RJ',
  cfop: '6102',
};

describe('residuais da transicao (calcular-tributos)', () => {
  it('2026 aplica 100% da aliquota antiga, nao 100% da base', () => {
    const r = calcularTributosReforma(OPERACAO, 2026);
    expect(r.icmsResidual).toBeCloseTo(18_000, 2);
    expect(r.issResidual).toBeCloseTo(5_000, 2);
    expect(r.pisResidual).toBeCloseTo(1_650, 2);
    expect(r.cofinsResidual).toBeCloseTo(7_600, 2);
    expect(r.totalTributosAntigos).toBeCloseTo(32_250, 2);
  });

  it('2027 zera PIS/COFINS e mantem ICMS/ISS', () => {
    const r = calcularTributosReforma(OPERACAO, 2027);
    expect(r.pisResidual).toBe(0);
    expect(r.cofinsResidual).toBe(0);
    expect(r.totalTributosAntigos).toBeCloseTo(23_000, 2);
  });

  it('2029 aplica 90% da aliquota angiga', () => {
    const r = calcularTributosReforma(OPERACAO, 2029);
    expect(r.icmsResidual).toBeCloseTo(16_200, 2);
    expect(r.issResidual).toBeCloseTo(4_500, 2);
  });

  it('2033 zera todos os residuais', () => {
    const r = calcularTributosReforma(OPERACAO, 2033);
    expect(r.totalTributosAntigos).toBe(0);
  });

  it('respeita as aliquotas antigas informadas na operacao', () => {
    const r = calcularTributosReforma(
      { ...OPERACAO,"aliquotaICMS": 12, aliquotaISS: 2, aliquotaPIS: 0, aliquotaCOFINS: 0 },
      2026
    );
    expect(r.icmsResidual).toBeCloseTo(12_000, 2);
    expect(r.issResidual).toBeCloseTo(2_000, 2);
    expect(r.totalTributosAntigos).toBeCloseTo(14_000, 2);
  });

  it('marca CBS/IBS compensaveis apenas no ano-teste', () => {
    expect(calcularTributosReforma(OPERACAO, 2026).cbsIbsCompensavel).toBe(true);
    expect(calcularTributosReforma(OPERACAO, 2027).cbsIbsCompensavel).toBe(false);
  });
});
