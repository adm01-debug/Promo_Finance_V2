import { describe, it, expect } from 'vitest';
import { calcularTributosReforma } from '../calcular-tributos';
import type { DadosOperacao } from '../types';

const BASE: DadosOperacao = {
  valorOperacao: 100_000,
  tipoOperacao: 'venda',
  ufOrigem: 'SP',
  ufDestino: 'RJ',
  cfop: '6102',
};

const COM_ALIQUOTAS: DadosOperacao = {
  ...BASE,
  aliquotaICMS: 12,
  aliquotaISS: 2,
  aliquotaPIS: 0.65,
  aliquotaCOFINS: 3,
};

describe('aliquotas presumidas (achado 9 do ADR-003)', () => {
  it('sinaliza as quatro aliquotas quando a operacao nao informa nenhuma', () => {
    const r = calcularTributosReforma(BASE, 2026);
    expect(r.aliquotasPadrao).toEqual(['ICMS', 'ISS', 'PIS', 'COFINS']);
    expect(r.detalhamento.join('\n')).toContain('não informada na operação');
  });

  it('nao sinaliza nada quando todas as aliquotas vem da operacao', () => {
    const r = calcularTributosReforma(COM_ALIQUOTAS, 2026);
    expect(r.aliquotasPadrao).toEqual([]);
    expect(r.detalhamento.join('\n')).not.toContain('não informada na operação');
  });

  it('sinaliza apenas a aliquota faltante', () => {
    const r = calcularTributosReforma({ ...COM_ALIQUOTAS, aliquotaISS: undefined }, 2026);
    expect(r.aliquotasPadrao).toEqual(['ISS']);
    expect(r.detalhamento.join('\n')).toContain('Alíquota de ISS não informada');
  });

  it('mantem o valor apurado igual ao padrao (sinaliza sem alterar calculo)', () => {
    const semAliquota = calcularTributosReforma(BASE, 2026);
    expect(semAliquota.totalTributosAntigos).toBeCloseTo(32_250, 2);
    expect(semAliquota.icmsResidual).toBeCloseTo(18_000, 2);
  });
});
