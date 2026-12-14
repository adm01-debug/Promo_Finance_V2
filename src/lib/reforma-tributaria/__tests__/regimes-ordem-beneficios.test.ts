import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { aplicarOrdemBeneficios } from '@/types/reforma-tributaria';
import {
  aplicarRegimeEspecial,
  reducaoEfetivaRegimesEspeciais,
} from '../regras';
import { useComparativoRegimes } from '@/hooks/useComparativoRegimes';

describe('aplicarOrdemBeneficios (art. 7o-A da LC 214/2025)', () => {
  it('compõe reduções em cascata em vez de somar percentuais', () => {
    expect(aplicarOrdemBeneficios([60, 30])).toBeCloseTo(72, 6);
  });

  it('devolve a redução isolada quando há um único benefício', () => {
    expect(aplicarOrdemBeneficios([40])).toBeCloseTo(40, 6);
  });

  it('não reduz nada sem benefício e satura em 100%', () => {
    expect(aplicarOrdemBeneficios([])).toBe(0);
    expect(aplicarOrdemBeneficios([100, 50])).toBeCloseTo(100, 6);
  });
});

describe('aplicarRegimeEspecial compõe o regime da operação com benefícios adicionais', () => {
  it('mantém o resultado anterior quando só há o regime da operação', () => {
    const r = aplicarRegimeEspecial(10, 20, 'bares_restaurantes');

    expect(r.cbs).toBeCloseTo(6, 6);
    expect(r.ibs).toBeCloseTo(12, 6);
    expect(r.reducaoEfetivaCBS).toBeCloseTo(40, 6);
    expect(r.reducaoEfetivaIBS).toBeCloseTo(40, 6);
  });

  it('aplica o adicional sobre a base remanescente, não sobre a original', () => {
    const r = aplicarRegimeEspecial(10, 20, 'bares_restaurantes', {
      reducaoCBS: 30,
      reducaoIBS: 30,
    });

    expect(r.reducaoEfetivaCBS).toBeCloseTo(58, 6);
    expect(r.cbs).toBeCloseTo(4.2, 6);
    expect(r.cbs).toBeLessThan(6);
  });

  it('devolve alíquotas intactas quando não há regime nem adicional', () => {
    const r = aplicarRegimeEspecial(10, 20);

    expect(r.cbs).toBe(10);
    expect(r.ibs).toBe(20);
    expect(r.reducaoEfetivaCBS).toBe(0);
    expect(r.reducaoEfetivaIBS).toBe(0);
  });
});

describe('reducaoEfetivaRegimesEspeciais', () => {
  it('ignora regimes inativos e reduções ausentes', () => {
    const r = reducaoEfetivaRegimesEspeciais([
      { reducao_cbs: 60, reducao_ibs: 60, ativo: true },
      { reducao_cbs: 30, reducao_ibs: 30, ativo: false },
      { reducao_cbs: null, reducao_ibs: null, ativo: true },
    ]);

    expect(r.cbs).toBeCloseTo(60, 6);
    expect(r.ibs).toBeCloseTo(60, 6);
  });

  it('combina dois regimes ativos pela ordem de benefícios', () => {
    const r = reducaoEfetivaRegimesEspeciais([
      { reducao_cbs: 60, reducao_ibs: 60, ativo: true },
      { reducao_cbs: 30, reducao_ibs: 30, ativo: true },
    ]);

    expect(r.cbs).toBeCloseTo(72, 6);
    expect(r.ibs).toBeCloseTo(72, 6);
  });
});

describe('useComparativoRegimes aplica os regimes especiais da empresa', () => {
  it('reduz CBS/IBS do comparativo quando há regime ativo', () => {
    const semRegime = renderHook(() => useComparativoRegimes());
    const comRegime = renderHook(() =>
      useComparativoRegimes([{ reducao_cbs: 60, reducao_ibs: 60, ativo: true }])
    );

    const lucroRealSem = semRegime.result.current.resultado.resultados[0];
    const lucroRealCom = comRegime.result.current.resultado.resultados[0];

    expect(lucroRealSem.cbs).toBeGreaterThan(0);
    expect(lucroRealCom.cbs).toBeLessThan(lucroRealSem.cbs);
    expect(lucroRealCom.ibs).toBeLessThan(lucroRealSem.ibs);
    expect(comRegime.result.current.reducaoRegimes.cbs).toBeCloseTo(60, 6);
    expect(lucroRealCom.observacoes.join(' ')).toContain('redução efetiva');
  });
});