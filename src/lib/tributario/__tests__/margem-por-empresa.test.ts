/**
 * Margem média histórica por empresa, derivada de receita recebida menos
 * despesa paga nos últimos 12 meses.
 */
import { describe, expect, it } from 'vitest';
import { margemPorEmpresa, type MovimentoMargem } from '../margem-por-empresa';

const REF = new Date('2026-12-17T12:00:00.000Z');

function mov(over: Partial<MovimentoMargem>): MovimentoMargem {
  return {
    empresa_id: 'e1',
    valor: 1_000,
    valor_efetivo: null,
    valor_final: null,
    data_competencia: '2026-06-01',
    status: 'pago',
    ...over,
  };
}

describe('margemPorEmpresa', () => {
  it('calcula (receita - despesa) / receita em pontos percentuais', () => {
    const mapa = margemPorEmpresa(
      [mov({ valor_efetivo: 100_000 })],
      [mov({ valor_efetivo: 40_000 })],
      REF
    );
    expect(mapa.e1).toBe(60);
  });

  it('devolve margem negativa quando a despesa supera a receita', () => {
    const mapa = margemPorEmpresa(
      [mov({ valor_efetivo: 10_000 })],
      [mov({ valor_efetivo: 15_000 })],
      REF
    );
    expect(mapa.e1).toBe(-50);
  });

  it('empresa sem receita fica fora do mapa: margem nao definida != margem zero', () => {
    const mapa = margemPorEmpresa([], [mov({ valor_efetivo: 5_000 })], REF);
    expect(mapa).toEqual({});
  });

  it('ignora cancelados e o que nao foi efetivado', () => {
    const mapa = margemPorEmpresa(
      [
        mov({ valor_efetivo: 100_000 }),
        mov({ valor_efetivo: 999_999, status: 'cancelado' }),
        mov({ valor_efetivo: 888_888, status: 'pendente' }),
      ],
      [
        mov({ valor_efetivo: 20_000 }),
        mov({ valor_efetivo: 777_777, status: 'cancelado' }),
      ],
      REF
    );
    expect(mapa.e1).toBe(80);
  });

  it('ignora movimentos fora da janela de 12 meses', () => {
    const mapa = margemPorEmpresa(
      [
        mov({ valor_efetivo: 100_000 }),
        mov({ valor_efetivo: 50_000, data_competencia: '2024-01-05' }),
      ],
      [mov({ valor_efetivo: 50_000, data_competencia: '2024-03-05' })],
      REF
    );
    expect(mapa.e1).toBe(100);
  });

  it('usa valor_efetivo, depois valor_final, depois valor', () => {
    const mapa = margemPorEmpresa(
      [mov({ valor: 1_000, valor_final: 2_000, valor_efetivo: 3_000 })],
      [],
      REF
    );
    expect(mapa.e1).toBe(100);
  });

  it('separa empresas diferentes', () => {
    const mapa = margemPorEmpresa(
      [mov({ empresa_id: 'a', valor_efetivo: 10_000 }), mov({ empresa_id: 'b', valor_efetivo: 10_000 })],
      [mov({ empresa_id: 'a', valor_efetivo: 5_000 })],
      REF
    );
    expect(mapa).toEqual({ a: 50, b: 100 });
  });
});
