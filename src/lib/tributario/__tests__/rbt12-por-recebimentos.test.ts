/**
 * RBT12 derivado do caixa real: fallback para empresa que nunca simulou regime.
 */
import { describe, expect, it } from 'vitest';
import {
  mesclarRbt12,
  rbt12PorRecebimentos,
  type ContaRecebidaRbt12,
} from '../rbt12-por-empresa';

const REF = new Date('2026-12-17T12:00:00.000Z');

function conta(over: Partial<ContaRecebidaRbt12>): ContaRecebidaRbt12 {
  return {
    empresa_id: 'e1',
    valor: 1_000,
    valor_recebido: null,
    valor_final: null,
    data_emissao: '2026-06-01',
    data_vencimento: '2026-07-01',
    data_recebimento: null,
    status: 'pago',
    ...over,
  };
}

describe('rbt12PorRecebimentos', () => {
  it('soma o que foi recebido dentro dos ultimos 12 meses', () => {
    const mapa = rbt12PorRecebimentos(
      [
        conta({ valor: 30_000 }),
        conta({ valor: 20_000, data_emissao: '2026-02-10' }),
      ],
      REF
    );
    expect(mapa).toEqual({ e1: 50_000 });
  });

  it('ignora conta cuja competencia caiu antes da janela', () => {
    const mapa = rbt12PorRecebimentos(
      [conta({ valor: 30_000, data_emissao: '2025-01-10' })],
      REF
    );
    expect(mapa).toEqual({});
  });

  it('ignora canceladas e as que ainda nao foram recebidas', () => {
    const mapa = rbt12PorRecebimentos(
      [
        conta({ valor: 99_000, status: 'cancelado' }),
        conta({ valor: 88_000, status: 'pendente' }),
        conta({ valor: 5_000, status: 'pago' }),
      ],
      REF
    );
    expect(mapa).toEqual({ e1: 5_000 });
  });

  it('prefere valor_recebido, depois valor_final, depois valor', () => {
    const mapa = rbt12PorRecebimentos(
      [
        conta({ valor: 1_000, valor_final: 1_100, valor_recebido: 1_050 }),
        conta({ valor: 2_000, valor_final: 2_200 }),
        conta({ valor: 3_000 }),
        conta({ valor: 4_000, data_emissao: '2026-03-01' }),
      ],
      REF
    );
    expect(mapa.e1).toBeCloseTo(1_050 + 2_200 + 3_000 + 4_000, 2);
  });

  it('usa data_recebimento como competencia quando existe', () => {
    const mapa = rbt12PorRecebimentos(
      [conta({ valor: 12_000, data_emissao: '2024-01-02', data_recebimento: '2026-05-05' })],
      REF
    );
    expect(mapa).toEqual({ e1: 12_000 });
  });

  it('empresa sem receita fica fora do mapa, nao vira zero', () => {
    const mapa = rbt12PorRecebimentos([conta({ empresa_id: 'e2', valor: 0 })], REF);
    expect(mapa).toEqual({});
  });
});

describe('mesclarRbt12', () => {
  it('a simulacao declarada tem prioridade sobre o caixa real', () => {
    expect(mesclarRbt12({ e1: 4_000_000 }, { e1: 900_000, e2: 120_000 })).toEqual({
      e1: 4_000_000,
      e2: 120_000,
    });
  });
});
