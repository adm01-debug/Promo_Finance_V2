import { describe, it, expect } from 'vitest';
import type { PontoHistorico } from '../historico';
import { classificarConformidade } from '../conformidade';
import {
  somarCompetencia,
  distanciaCompetencias,
  ajustarTendencia,
  contarLacunas,
  projetarConformidade,
  montarSerieProjecao,
  RISCO_PROJETADO_LABEL,
  MIN_OBSERVACOES,
  HORIZONTE_PADRAO,
  LIMIAR_ALERTA,
  FATOR_BANDA,
} from '../projecao';

function ponto(competencia: string, score: number): PontoHistorico {
  return {
    competencia,
    score,
    nivel: classificarConformidade(score),
    total: 10,
    entregues: 10,
    vencidasPendentes: 0,
    entreguesComAtraso: 0,
    pontualidade: 100,
    multaRegistrada: 0,
  };
}

/** Série com score constante — inclinação zero, R² por definição 1. */
const constante = [ponto('2026-01', 80), ponto('2026-02', 80), ponto('2026-03', 80)];

/** Série em queda perfeita de 10 pontos por competência. */
const queda = [ponto('2026-01', 100), ponto('2026-02', 90), ponto('2026-03', 80)];

describe('somarCompetencia', () => {
  it('soma e subtrai meses atravessando o ano', () => {
    expect(somarCompetencia('2026-01', 1)).toBe('2026-02');
    expect(somarCompetencia('2026-12', 1)).toBe('2027-01');
    expect(somarCompetencia('2026-01', -1)).toBe('2025-12');
    expect(somarCompetencia('2026-06', 12)).toBe('2027-06');
    expect(somarCompetencia('2026-06', -18)).toBe('2024-12');
  });

  it('é identidade para n = 0 e trunca n fracionário', () => {
    expect(somarCompetencia('2026-05', 0)).toBe('2026-05');
    expect(somarCompetencia('2026-05', 1.9)).toBe('2026-06');
    expect(somarCompetencia('2026-05', -1.9)).toBe('2026-04');
  });

  it('devolve a entrada intacta quando o formato não é AAAA-MM', () => {
    expect(somarCompetencia('2026-13', 1)).toBe('2026-13');
    expect(somarCompetencia('2026-00', 1)).toBe('2026-00');
    expect(somarCompetencia('26-01', 1)).toBe('26-01');
    expect(somarCompetencia('', 1)).toBe('');
  });

  it('preenche o ano com zeros à esquerda', () => {
    expect(somarCompetencia('0001-01', -1)).toBe('0000-12');
  });
});

describe('distanciaCompetencias', () => {
  it('conta meses nos dois sentidos', () => {
    expect(distanciaCompetencias('2026-01', '2026-04')).toBe(3);
    expect(distanciaCompetencias('2026-04', '2026-01')).toBe(-3);
    expect(distanciaCompetencias('2026-01', '2026-01')).toBe(0);
    expect(distanciaCompetencias('2025-11', '2026-02')).toBe(3);
  });

  it('devolve 0 quando qualquer lado tem formato inválido', () => {
    expect(distanciaCompetencias('2026-13', '2026-01')).toBe(0);
    expect(distanciaCompetencias('2026-01', 'x')).toBe(0);
  });
});

describe('ajustarTendencia', () => {
  it('série vazia devolve intercepto 100 e nada estimado', () => {
    expect(ajustarTendencia([])).toEqual({
      intercepto: 100,
      inclinacao: 0,
      r2: 0,
      erroPadrao: 0,
      n: 0,
    });
  });

  it('série de um ponto usa o próprio score como intercepto', () => {
    expect(ajustarTendencia([ponto('2026-01', 73.5)])).toEqual({
      intercepto: 73.5,
      inclinacao: 0,
      r2: 0,
      erroPadrao: 0,
      n: 1,
    });
  });

  it('ajusta reta exata numa queda linear', () => {
    const a = ajustarTendencia(queda);
    expect(a.inclinacao).toBe(-10);
    expect(a.intercepto).toBe(100);
    expect(a.r2).toBe(1);
    expect(a.erroPadrao).toBe(0);
    expect(a.n).toBe(3);
  });

  it('série constante tem inclinação zero e R² 1 (sqTot e sqRes nulos)', () => {
    const a = ajustarTendencia(constante);
    expect(a.inclinacao).toBe(0);
    expect(a.intercepto).toBe(80);
    expect(a.r2).toBe(1);
  });

  it('estima erro-padrão quando há resíduo e graus de liberdade', () => {
    const a = ajustarTendencia([
      ponto('2026-01', 90),
      ponto('2026-02', 80),
      ponto('2026-03', 85),
      ponto('2026-04', 70),
    ]);
    expect(a.inclinacao).toBeLessThan(0);
    expect(a.erroPadrao).toBeGreaterThan(0);
    expect(a.r2).toBeGreaterThan(0);
    expect(a.r2).toBeLessThan(1);
  });

  it('com n = 2 não há graus de liberdade: erroPadrao fica 0', () => {
    const a = ajustarTendencia([ponto('2026-01', 100), ponto('2026-02', 50)]);
    expect(a.n).toBe(2);
    expect(a.inclinacao).toBe(-50);
    expect(a.erroPadrao).toBe(0);
  });

  it('arredonda os coeficientes em 3 casas', () => {
    const a = ajustarTendencia([ponto('2026-01', 1), ponto('2026-02', 2), ponto('2026-03', 2)]);
    expect(a.inclinacao).toBe(0.5);
    expect(String(a.intercepto).split('.')[1]?.length ?? 0).toBeLessThanOrEqual(3);
  });
});

describe('contarLacunas', () => {
  it('não há lacuna em série de 0 ou 1 ponto', () => {
    expect(contarLacunas([])).toBe(0);
    expect(contarLacunas([ponto('2026-01', 90)])).toBe(0);
  });

  it('série contígua tem zero lacunas', () => {
    expect(contarLacunas(queda)).toBe(0);
  });

  it('conta as competências ausentes no intervalo', () => {
    expect(contarLacunas([ponto('2026-01', 90), ponto('2026-04', 80)])).toBe(2);
    expect(contarLacunas([ponto('2026-01', 90), ponto('2026-03', 85), ponto('2026-06', 80)])).toBe(
      3
    );
  });

  it('nunca devolve negativo, mesmo com competências repetidas', () => {
    expect(contarLacunas([ponto('2026-01', 90), ponto('2026-01', 80)])).toBe(0);
  });
});

describe('projetarConformidade — série vazia', () => {
  it('devolve o estado neutro, não confiável', () => {
    const r = projetarConformidade([]);
    expect(r.pontos).toEqual([]);
    expect(r.scoreAtual).toBe(100);
    expect(r.scoreFinal).toBe(100);
    expect(r.variacao).toBe(0);
    expect(r.risco).toBe('estavel');
    expect(r.competenciaCritica).toBeNull();
    expect(r.confiavel).toBe(false);
    expect(r.lacunas).toBe(0);
    expect(r.resumo).toMatch(/Sem histórico suficiente/);
  });
});

describe('projetarConformidade — horizonte', () => {
  it('usa 3 competências por padrão', () => {
    expect(projetarConformidade(constante).pontos).toHaveLength(HORIZONTE_PADRAO);
  });

  it('limita o horizonte a [1, 12] e trunca fracionário', () => {
    expect(projetarConformidade(constante, 0).pontos).toHaveLength(1);
    expect(projetarConformidade(constante, -5).pontos).toHaveLength(1);
    expect(projetarConformidade(constante, 99).pontos).toHaveLength(12);
    expect(projetarConformidade(constante, 2.9).pontos).toHaveLength(2);
  });

  it('cai no padrão quando o horizonte não é finito', () => {
    expect(projetarConformidade(constante, Number.NaN).pontos).toHaveLength(HORIZONTE_PADRAO);
    expect(projetarConformidade(constante, Number.POSITIVE_INFINITY).pontos).toHaveLength(
      HORIZONTE_PADRAO
    );
  });

  it('as competências projetadas seguem a última observada', () => {
    const r = projetarConformidade(constante, 3);
    expect(r.pontos.map((p) => p.competencia)).toEqual(['2026-04', '2026-05', '2026-06']);
  });
});

describe('projetarConformidade — projeção e banda', () => {
  it('projeta a continuação da reta e trunca em [0, 100]', () => {
    const r = projetarConformidade(queda, 12);
    expect(r.pontos[0].score).toBe(70);
    expect(r.pontos[1].score).toBe(60);
    // A reta cruzaria o zero; o indicador não passa disso.
    expect(r.pontos.at(-1)!.score).toBe(0);
    expect(r.pontos.every((p) => p.score >= 0 && p.score <= 100)).toBe(true);
    expect(r.pontos.every((p) => p.minimo >= 0 && p.maximo <= 100)).toBe(true);
  });

  it('classifica o nível de cada ponto projetado pela régua de conformidade', () => {
    const r = projetarConformidade(queda, 4);
    expect(r.pontos.map((p) => p.score)).toEqual([70, 60, 50, 40]);
    expect(r.pontos.map((p) => p.nivel)).toEqual(['atencao', 'atencao', 'critico', 'critico']);
  });

  it('banda nula quando o ajuste é exato e a série é constante', () => {
    const r = projetarConformidade(constante);
    expect(r.ajuste.erroPadrao).toBe(0);
    expect(r.pontos.every((p) => p.minimo === p.score && p.maximo === p.score)).toBe(true);
  });

  it('usa o erro-padrão × 1,96 × √k quando estimável', () => {
    const serie = [
      ponto('2026-01', 90),
      ponto('2026-02', 80),
      ponto('2026-03', 85),
      ponto('2026-04', 70),
    ];
    const r = projetarConformidade(serie, 2);
    const bruto1 = r.ajuste.intercepto + r.ajuste.inclinacao * 4;
    const margem1 = r.ajuste.erroPadrao * FATOR_BANDA;
    expect(r.pontos[0].minimo).toBeCloseTo(Math.round((bruto1 - margem1) * 10) / 10, 1);
    // a banda do segundo ponto é mais larga (√2)
    const largura = (p: { minimo: number; maximo: number }) => p.maximo - p.minimo;
    expect(largura(r.pontos[1])).toBeGreaterThan(largura(r.pontos[0]));
  });

  it('sem graus de liberdade usa a amplitude observada como banda', () => {
    const r = projetarConformidade([ponto('2026-01', 100), ponto('2026-02', 80)], 1);
    expect(r.ajuste.erroPadrao).toBe(0);
    // amplitude = |100 - 80| = 20 em relação ao score atual
    expect(r.pontos[0].maximo - r.pontos[0].minimo).toBeCloseTo(40, 1);
    expect(r.confiavel).toBe(false);
  });
});

describe('projetarConformidade — risco, ponto crítico e resumo', () => {
  it('marca risco crítico quando o score final cai abaixo do limiar', () => {
    const r = projetarConformidade(queda, 3);
    expect(r.scoreFinal).toBeLessThan(LIMIAR_ALERTA);
    expect(r.risco).toBe('critico');
    expect(r.competenciaCritica).toBe('2026-05');
  });

  it('marca atenção em queda moderada que ainda não cruza o limiar', () => {
    const serie = [ponto('2026-01', 100), ponto('2026-02', 99), ponto('2026-03', 98)];
    const r = projetarConformidade(serie, 3);
    expect(r.risco).toBe('atencao');
    expect(r.competenciaCritica).toBeNull();
    expect(r.variacao).toBeLessThanOrEqual(-2);
  });

  it('marca melhora quando a projeção sobe o bastante', () => {
    const serie = [ponto('2026-01', 80), ponto('2026-02', 85), ponto('2026-03', 90)];
    const r = projetarConformidade(serie, 2);
    expect(r.risco).toBe('melhora');
    expect(r.variacao).toBeGreaterThanOrEqual(2);
  });

  it('marca estável quando a variação é pequena', () => {
    const r = projetarConformidade(constante, 3);
    expect(r.risco).toBe('estavel');
    expect(r.variacao).toBe(0);
  });

  it('resumo confiável cita os dois scores e o sinal da variação', () => {
    const r = projetarConformidade(constante, 1);
    expect(r.confiavel).toBe(true);
    expect(r.resumo).toBe('Projeção para 1 competência: score de 80.0 para 80.0 (+0.0 pontos).');
    const sobe = projetarConformidade(
      [ponto('2026-01', 80), ponto('2026-02', 85), ponto('2026-03', 90)],
      2
    );
    expect(sobe.resumo).toContain('competências');
    expect(sobe.resumo).toMatch(/\(\+\d/);
    expect(projetarConformidade(queda, 2).resumo).toMatch(/\(-\d/);
  });

  it('resumo preliminar quando há menos de MIN_OBSERVACOES', () => {
    expect(MIN_OBSERVACOES).toBe(3);
    const um = projetarConformidade([ponto('2026-01', 90)]);
    expect(um.confiavel).toBe(false);
    expect(um.resumo).toBe(
      'Projeção preliminar com 1 competência de histórico: confiabilidade limitada.'
    );
    const dois = projetarConformidade([ponto('2026-01', 90), ponto('2026-02', 90)]);
    expect(dois.resumo).toContain('2 competências');
  });

  it('reporta as lacunas da série observada', () => {
    const r = projetarConformidade([
      ponto('2026-01', 90),
      ponto('2026-03', 85),
      ponto('2026-06', 80),
    ]);
    expect(r.lacunas).toBe(3);
  });
});

describe('montarSerieProjecao', () => {
  it('ancora a linha projetada no último observado e acrescenta os pontos futuros', () => {
    const projecao = projetarConformidade(queda, 2);
    const serie = montarSerieProjecao(queda, projecao);

    expect(serie).toHaveLength(5);
    expect(serie[0]).toEqual({
      competencia: '2026-01',
      observado: 100,
      projetado: null,
      minimo: null,
      banda: null,
    });
    expect(serie[2]).toEqual({
      competencia: '2026-03',
      observado: 80,
      projetado: 80,
      minimo: 80,
      banda: 0,
    });
    expect(serie[3]).toMatchObject({ competencia: '2026-04', observado: null, projetado: 70 });
    // margemBase cai na amplitude observada (erroPadrao 0 com n = 3 exato):
    // |100 - 80| = 20, e a banda do 2º ponto abre por √2.
    expect(serie[4].banda).toBeCloseTo(56.6, 1);
  });

  it('calcula a banda como maximo - minimo, nunca negativa', () => {
    const serie = [
      ponto('2026-01', 90),
      ponto('2026-02', 80),
      ponto('2026-03', 85),
      ponto('2026-04', 70),
    ];
    const projecao = projetarConformidade(serie, 2);
    const unificada = montarSerieProjecao(serie, projecao);
    const futuros = unificada.slice(4);
    expect(futuros).toHaveLength(2);
    futuros.forEach((p, i) => {
      expect(p.banda).toBeCloseTo(
        Math.round((projecao.pontos[i].maximo - projecao.pontos[i].minimo) * 10) / 10,
        1
      );
      expect(p.banda!).toBeGreaterThanOrEqual(0);
    });
  });

  it('histórico vazio devolve só os pontos projetados', () => {
    const projecao = projetarConformidade([]);
    expect(montarSerieProjecao([], projecao)).toEqual([]);
  });
});

describe('RISCO_PROJETADO_LABEL', () => {
  it('tem rótulo em pt-BR para os quatro riscos', () => {
    expect(RISCO_PROJETADO_LABEL).toEqual({
      critico: 'Risco crítico',
      atencao: 'Atenção',
      estavel: 'Estável',
      melhora: 'Em melhora',
    });
  });
});
