import { describe, expect, it } from 'vitest';
import { CRONOGRAMA_OFICIAL } from '../cronograma-oficial';
import { CRONOGRAMA_IBS_CBS } from '../../../../supabase/functions/_shared/cronograma-ibs-cbs';

describe('alíquotas de IBS/CBS: a tela e o servidor usam o mesmo número', () => {
  it('cobrem os mesmos anos', () => {
    expect(CRONOGRAMA_IBS_CBS.map((l) => l.ano)).toEqual(CRONOGRAMA_OFICIAL.map((l) => l.ano));
  });

  it.each(CRONOGRAMA_OFICIAL)('$ano', ({ ano, cbs, ibsUf, ibsMun }) => {
    const servidor = CRONOGRAMA_IBS_CBS.find((l) => l.ano === ano);
    expect(servidor?.cbs).toBeCloseTo(cbs, 6);
    expect(servidor?.ibs).toBeCloseTo(ibsUf + ibsMun, 6);
  });
});
