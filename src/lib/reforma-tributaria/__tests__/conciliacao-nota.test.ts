import { describe, expect, it } from 'vitest';
import { conciliarTributosDaNota } from '../conciliacao-nota';

const ALIQUOTA = { cbs: 10, ibs: 5 };

describe('conciliarTributosDaNota', () => {
  it('nota sem destaque de IBS/CBS nao vira divergencia', () => {
    expect(
      conciliarTributosDaNota({ valor_total: 1000, valor_icms: 180 } as never, ALIQUOTA)
    ).toBeNull();
  });

  it('nota com IBS/CBS destacado igual ao esperado fica conciliada', () => {
    const nota = { valor_total: 1000, v_bc_ibscbs: 1000, v_cbs: 100, v_ibs: 50 };
    expect(conciliarTributosDaNota(nota, ALIQUOTA)).toBeNull();
  });

  it('compara o IBS/CBS da nota, nao o ICMS do regime antigo', () => {
    // ICMS igual ao CBS+IBS esperado e CBS/IBS nao destacados: nao ha o que
    // conciliar — era esse caso que acusava divergencia em toda nota.
    const soIcms = { valor_total: 1000, valor_icms: 150 };
    expect(conciliarTributosDaNota(soIcms, ALIQUOTA)).toBeNull();

    // CBS/IBS corretos mesmo com ICMS zerado: conciliado.
    const semIcms = { valor_total: 1000, v_bc_ibscbs: 1000, v_cbs: 100, v_ibs: 50, valor_icms: 0 };
    expect(conciliarTributosDaNota(semIcms, ALIQUOTA)).toBeNull();
  });

  it('aponta divergencia com os valores da nota e a gravidade', () => {
    const nota = { valor_total: 1000, v_bc_ibscbs: 1000, v_cbs: 10, v_ibs: 5 };
    const d = conciliarTributosDaNota(nota, ALIQUOTA);
    expect(d).not.toBeNull();
    expect(d?.esperado).toBeCloseTo(150, 2);
    expect(d?.encontrado).toBeCloseTo(15, 2);
    expect(d?.diferenca).toBeCloseTo(-135, 2);
    expect(d?.cbsEsperado).toBeCloseTo(100, 2);
    expect(d?.gravidade).toBe('alta');
  });

  it('usa o valor total quando a nota nao traz a base do grupo', () => {
    const nota = { valor_total: 200, v_cbs: 0.2, v_ibs: 0 };
    const d = conciliarTributosDaNota(nota, { cbs: 10, ibs: 0 });
    expect(d?.base).toBe(200);
    expect(d?.esperado).toBeCloseTo(20, 2);
    expect(d?.gravidade).toBe('media');
  });

  it('tolerancia de R$ 1 absorve arredondamento e nao esconde R$ 1,01', () => {
    const ok = { valor_total: 100, v_bc_ibscbs: 100, v_cbs: 11, v_ibs: 0 };
    expect(conciliarTributosDaNota(ok, { cbs: 10, ibs: 0 })).toBeNull();
    expect(conciliarTributosDaNota({ ...ok, v_cbs: 11.01 }, { cbs: 10, ibs: 0 })).not.toBeNull();
  });
});
