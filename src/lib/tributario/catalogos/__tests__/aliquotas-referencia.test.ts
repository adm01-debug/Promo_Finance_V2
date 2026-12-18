import { describe, expect, it } from 'vitest';
import {
  divergenciaEmPontosPercentuais,
  fracaoDePercentual,
  resumirAliquotasReferencia,
  type AliquotaReferencia,
} from '../aliquotas-referencia';

function linha(parcial: Partial<AliquotaReferencia>): AliquotaReferencia {
  return {
    tributo: 'cbs',
    uf: null,
    municipio_ibge: null,
    aliquota: 0,
    fonte: 'RFB',
    carregadoEm: '2026-12-14T08:20:06Z',
    ...parcial,
  };
}

const linhas: AliquotaReferencia[] = [
  linha({ tributo: 'cbs', aliquota: 0.113 }),
  linha({ tributo: 'ibs_uf', uf: 'SP', aliquota: 0.0005 }),
  linha({ tributo: 'ibs_mun', uf: 'SP', municipio_ibge: '3550308', aliquota: 0.0005 }),
  linha({ tributo: 'ibs_mun', uf: 'RJ', municipio_ibge: '3304557', aliquota: 0.0007 }),
];

describe('catalogo de alíquotas de referência', () => {
  it('converte pontos percentuais do cronograma para fração', () => {
    expect(fracaoDePercentual(0.9)).toBeCloseTo(0.009, 6);
    expect(fracaoDePercentual(0.05)).toBeCloseTo(0.0005, 6);
    expect(fracaoDePercentual(Number.NaN)).toBe(0);
  });

  it('resume CBS, IBS estadual e a média municipal do ano', () => {
    const resumo = resumirAliquotasReferencia(linhas, 2026);

    expect(resumo.cbs).toBeCloseTo(0.113, 6);
    expect(resumo.ibsUf).toBeCloseTo(0.0005, 6);
    expect(resumo.ibsMun).toBeCloseTo(0.0006, 6);
    expect(resumo.total).toBeCloseTo(0.1141, 6);
    expect(resumo.municipios).toBe(2);
    expect(resumo.fonte).toBe('RFB');
    expect(resumo.carregadoEm).toBe('2026-12-14T08:20:06Z');
  });

  it('sem parcela municipal não inventa total', () => {
    const resumo = resumirAliquotasReferencia([linha({ tributo: 'cbs', aliquota: 0.113 })], 2026);

    expect(resumo.ibsUf).toBeNull();
    expect(resumo.ibsMun).toBeNull();
    expect(resumo.total).toBeNull();
    expect(resumo.municipios).toBe(0);
  });

  it('mede a divergência entre motor (p.p.) e referência (fração)', () => {
    expect(divergenciaEmPontosPercentuais(0.1, 0.0005)).toBeCloseTo(0.05, 6);
    expect(divergenciaEmPontosPercentuais(0.05, 0.0005)).toBe(0);
    expect(divergenciaEmPontosPercentuais(0.005, null)).toBeNull();
  });
});
