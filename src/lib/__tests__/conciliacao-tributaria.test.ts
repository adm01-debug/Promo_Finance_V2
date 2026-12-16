import { describe, expect, it } from 'vitest';
import {
  calcularDivergenciasConciliacao,
  type EntradaConciliacao,
} from '@/lib/conciliacao-tributaria';

const agora = () => new Date('2026-12-15T12:00:00Z');

function entrada(over: Partial<EntradaConciliacao> = {}): EntradaConciliacao {
  return {
    competencia: '2026-01',
    aliquotas: { cbs: 0.9, ibs: 0.1 },
    operacoes: [],
    apuracao: null,
    creditos: [],
    agora,
    ...over,
  };
}

describe('calcularDivergenciasConciliacao (FIS-25)', () => {
  it('não acusa divergência quando CBS/IBS destacado bate com a base', () => {
    // base 10.000 × (0,9% CBS + 0,1% IBS) = 100
    const divergencias = calcularDivergenciasConciliacao(
      entrada({
        operacoes: [
          {
            id: 'op-1',
            competencia: '2026-01',
            documento_numero: '000123',
            base_calculo: 10_000,
            cbs_valor: 90,
            ibs_valor: 10,
          },
        ],
        apuracao: { id: 'apu-1', competencia: '2026-01', cbs_debitos: 90, ibs_debitos: 10 },
      })
    );

    expect(divergencias).toEqual([]);
  });

  it('acusa divergência de apuração apenas de CBS', () => {
    const divergencias = calcularDivergenciasConciliacao(
      entrada({
        operacoes: [
          {
            id: 'op-1',
            competencia: '2026-01',
            base_calculo: 10_000,
            cbs_valor: 90,
            ibs_valor: 10,
          },
        ],
        apuracao: { id: 'apu-1', competencia: '2026-01', cbs_debitos: 50, ibs_debitos: 10 },
      })
    );

    const apuracao = divergencias.filter((d) => d.tipo === 'apuracao');
    expect(apuracao).toHaveLength(1);
    expect(apuracao[0].id).toBe('apuracao-cbs-apu-1');
    expect(apuracao[0].valorEsperado).toBe(90);
    expect(apuracao[0].valorEncontrado).toBe(50);
  });

  it('acusa divergência de apuração apenas de IBS', () => {
    const divergencias = calcularDivergenciasConciliacao(
      entrada({
        operacoes: [
          {
            id: 'op-1',
            competencia: '2026-01',
            base_calculo: 10_000,
            cbs_valor: 90,
            ibs_valor: 10,
          },
        ],
        apuracao: { id: 'apu-1', competencia: '2026-01', cbs_debitos: 90, ibs_debitos: 4 },
      })
    );

    const apuracao = divergencias.filter((d) => d.tipo === 'apuracao');
    expect(apuracao).toHaveLength(1);
    expect(apuracao[0].id).toBe('apuracao-ibs-apu-1');
    expect(apuracao[0].valorEncontrado).toBe(4);
  });

  it('acusa operação com tributo destacado fora da base', () => {
    const divergencias = calcularDivergenciasConciliacao(
      entrada({
        operacoes: [
          {
            id: 'op-9',
            competencia: '2026-01',
            documento_numero: '000999',
            base_calculo: 1_000,
            cbs_valor: 90,
            ibs_valor: 10,
          },
        ],
      })
    );

    expect(divergencias).toHaveLength(1);
    expect(divergencias[0].id).toBe('operacao-tributos-op-9');
    expect(divergencias[0].valorEsperado).toBe(10);
    expect(divergencias[0].valorEncontrado).toBe(100);
  });

  it('ignora operações de outra competência', () => {
    const divergencias = calcularDivergenciasConciliacao(
      entrada({
        operacoes: [
          {
            id: 'op-fora',
            competencia: '2025-12',
            base_calculo: 1_000,
            cbs_valor: 999,
            ibs_valor: 0,
          },
        ],
      })
    );

    expect(divergencias).toEqual([]);
  });
});
