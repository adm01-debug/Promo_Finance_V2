import { describe, expect, it } from 'vitest';

import {
  deltaPercentual,
  formatarKb,
  FUNCOES_RPC_PERMITIDAS,
  percentil,
  rankearRegressoes,
  resumirMetricasRpc,
  serieTemporalRpc,
  taxaErro,
  validarExcecaoIndice,
  validarRotuloBaseline,
  type LinhaComparacaoBaseline,
  type MetricaRpc,
} from '../observabilidade-banco';

const metrica = (over: Partial<MetricaRpc>): MetricaRpc => ({
  function_name: 'capture_slow_queries',
  duration_ms: 100,
  success: true,
  error_sqlstate: null,
  error_message: null,
  called_at: '2026-12-09T10:00:00.000Z',
  ...over,
});

describe('percentil', () => {
  it('interpola como percentile_cont', () => {
    expect(percentil([10, 20, 30, 40], 50)).toBe(25);
    expect(percentil([10, 20, 30, 40], 0)).toBe(10);
    expect(percentil([10, 20, 30, 40], 100)).toBe(40);
    expect(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBeCloseTo(9.55, 5);
  });

  it('não depende da ordem de entrada nem muta o array', () => {
    const entrada = [40, 10, 30, 20];
    expect(percentil(entrada, 50)).toBe(25);
    expect(entrada).toEqual([40, 10, 30, 20]);
  });

  it('devolve null sem amostras e ignora valores não finitos', () => {
    expect(percentil([], 95)).toBeNull();
    expect(percentil([Number.NaN, Infinity], 50)).toBeNull();
    expect(percentil([5, Number.NaN], 50)).toBe(5);
  });

  it('limita p fora de 0..100', () => {
    expect(percentil([1, 2, 3], 150)).toBe(3);
    expect(percentil([1, 2, 3], -5)).toBe(1);
  });
});

describe('taxaErro / deltaPercentual', () => {
  it('taxa de erro nunca é NaN', () => {
    expect(taxaErro(0, 0)).toBe(0);
    expect(taxaErro(10, 2)).toBe(0.2);
    expect(taxaErro(4, 9)).toBe(1);
  });

  it('delta é null quando a base não permite calcular', () => {
    expect(deltaPercentual(0, 10)).toBeNull();
    expect(deltaPercentual(-1, 10)).toBeNull();
    expect(deltaPercentual(100, 150)).toBe(50);
    expect(deltaPercentual(200, 100)).toBe(-50);
  });
});

describe('resumirMetricasRpc', () => {
  it('calcula p50/p95 só com sucessos e taxa de erro com todas as chamadas', () => {
    const linhas = [
      metrica({ duration_ms: 100 }),
      metrica({ duration_ms: 200 }),
      metrica({ duration_ms: 300 }),
      metrica({ duration_ms: 400 }),
      metrica({ duration_ms: 1, success: false, error_sqlstate: '42501', error_message: 'negado' }),
    ];
    const [r] = resumirMetricasRpc(linhas);
    expect(r.chamadas).toBe(5);
    expect(r.falhas).toBe(1);
    expect(r.taxaErro).toBeCloseTo(0.2, 5);
    expect(r.p50).toBe(250);
    expect(r.p95).toBeCloseTo(385, 5);
    expect(r.maxMs).toBe(400);
  });

  it('lista as falhas mais recentes primeiro, limitadas', () => {
    const falha = (hora: string, msg: string) =>
      metrica({ success: false, error_message: msg, called_at: `2026-12-09T${hora}:00:00.000Z` });
    const [r] = resumirMetricasRpc(
      [falha('08', 'a'), falha('11', 'd'), falha('09', 'b'), falha('10', 'c')],
      { limiteFalhas: 2 }
    );
    expect(r.ultimasFalhas.map((f) => f.error_message)).toEqual(['d', 'c']);
    expect(r.p95).toBeNull();
    expect(r.taxaErro).toBe(1);
  });

  it('ordena por p95 decrescente e deixa quem só falhou por último', () => {
    const r = resumirMetricasRpc([
      metrica({ function_name: 'rapida', duration_ms: 10 }),
      metrica({ function_name: 'lenta', duration_ms: 900 }),
      metrica({ function_name: 'so_falha', success: false }),
    ]);
    expect(r.map((x) => x.funcao)).toEqual(['lenta', 'rapida', 'so_falha']);
  });

  it('informa a chamada mais recente', () => {
    const [r] = resumirMetricasRpc([
      metrica({ called_at: '2026-12-09T09:00:00.000Z' }),
      metrica({ called_at: '2026-12-09T11:00:00.000Z' }),
    ]);
    expect(r.ultimaChamada).toBe('2026-12-09T11:00:00.000Z');
  });

  it('aceita duration_ms vindo como string numérica (numeric do Postgres)', () => {
    const [r] = resumirMetricasRpc([
      metrica({ duration_ms: '120.5' as unknown as number }),
      metrica({ duration_ms: '80' as unknown as number }),
    ]);
    expect(r.maxMs).toBe(120.5);
  });

  it('sem métricas devolve lista vazia', () => {
    expect(resumirMetricasRpc([])).toEqual([]);
  });
});

describe('serieTemporalRpc', () => {
  const agora = Date.parse('2026-12-09T12:00:00.000Z');

  it('cria baldes contínuos, incluindo os vazios, do mais antigo ao mais novo', () => {
    const serie = serieTemporalRpc(
      [
        metrica({ called_at: '2026-12-09T09:30:00.000Z', duration_ms: 100 }),
        metrica({ called_at: '2026-12-09T09:40:00.000Z', duration_ms: 300 }),
        metrica({ called_at: '2026-12-09T11:10:00.000Z', success: false }),
      ],
      { janelaHoras: 4, passoHoras: 1, agora }
    );
    expect(serie).toHaveLength(4);
    expect(serie.map((p) => p.inicio)).toEqual([
      '2026-12-09T08:00:00.000Z',
      '2026-12-09T09:00:00.000Z',
      '2026-12-09T10:00:00.000Z',
      '2026-12-09T11:00:00.000Z',
    ]);
    expect(serie.map((p) => p.chamadas)).toEqual([0, 2, 0, 1]);
    expect(serie[1].p95).toBeCloseTo(290, 5);
    expect(serie[2].p95).toBeNull();
    expect(serie[3].falhas).toBe(1);
  });

  it('descarta chamadas fora da janela', () => {
    const serie = serieTemporalRpc([metrica({ called_at: '2026-12-01T00:00:00.000Z' })], {
      janelaHoras: 24,
      passoHoras: 6,
      agora,
    });
    expect(serie.reduce((s, p) => s + p.chamadas, 0)).toBe(0);
  });

  it('parâmetros inválidos não geram série', () => {
    expect(serieTemporalRpc([], { janelaHoras: 0, passoHoras: 1 })).toEqual([]);
    expect(serieTemporalRpc([], { janelaHoras: 24, passoHoras: 0 })).toEqual([]);
  });
});

describe('rankearRegressoes', () => {
  const linha = (over: Partial<LinhaComparacaoBaseline>): LinhaComparacaoBaseline => ({
    queryid: 1,
    query: 'SELECT 1',
    baseline_calls: 100,
    current_calls: 100,
    calls_delta: 0,
    baseline_mean_ms: 10,
    current_mean_ms: 10,
    mean_delta_pct: 0,
    baseline_total_ms: 1000,
    current_total_ms: 1000,
    ...over,
  });

  it('ordena pelo tempo extra acumulado, não pelo percentual', () => {
    const r = rankearRegressoes([
      // +500%, mas só 5 chamadas: impacto (60-10)*5 = 250 ms
      linha({
        queryid: 1,
        baseline_mean_ms: 10,
        current_mean_ms: 60,
        current_calls: 5,
        mean_delta_pct: 500,
      }),
      // +80%, 1000 chamadas: impacto (18-10)*1000 = 8000 ms
      linha({
        queryid: 2,
        baseline_mean_ms: 10,
        current_mean_ms: 18,
        current_calls: 1000,
        mean_delta_pct: 80,
      }),
    ]);
    expect(r.map((x) => x.queryid)).toEqual(['2', '1']);
    expect(r[0].impactoMs).toBe(8000);
  });

  it('ignora queries novas (sem base), com poucas chamadas ou sem piora relevante', () => {
    const r = rankearRegressoes([
      linha({ queryid: 1, baseline_mean_ms: 0, current_mean_ms: 500, mean_delta_pct: null }),
      linha({ queryid: 2, current_calls: 2, current_mean_ms: 100, mean_delta_pct: 900 }),
      linha({ queryid: 3, current_mean_ms: 11, mean_delta_pct: 10 }),
      linha({ queryid: 4, current_mean_ms: 5, mean_delta_pct: -50 }),
    ]);
    expect(r).toEqual([]);
  });

  it('calcula o delta quando o banco não o informa e aceita números como string', () => {
    const r = rankearRegressoes([
      linha({
        queryid: '77',
        baseline_mean_ms: '10',
        current_mean_ms: '30',
        current_calls: '50',
        baseline_calls: '40',
        mean_delta_pct: null,
      }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].meanDeltaPct).toBeCloseTo(200, 5);
    expect(r[0].callsDeltaPct).toBeCloseTo(25, 5);
    expect(r[0].queryid).toBe('77');
  });

  it('respeita limite e limiares customizados', () => {
    const muitas = Array.from({ length: 15 }, (_, i) =>
      linha({ queryid: i + 1, current_mean_ms: 20 + i, mean_delta_pct: 100 + i * 10 })
    );
    expect(rankearRegressoes(muitas)).toHaveLength(10);
    expect(rankearRegressoes(muitas, { limite: 3 })).toHaveLength(3);
    expect(rankearRegressoes(muitas, { minDeltaPct: 250 }).length).toBeLessThan(15);
  });
});

describe('validações de formulário', () => {
  it('rótulo da baseline', () => {
    expect(validarRotuloBaseline('antes-do-deploy')).toBeNull();
    expect(validarRotuloBaseline('  ab ')).toMatch(/3 caracteres/);
    expect(validarRotuloBaseline('x'.repeat(65))).toMatch(/64/);
    expect(validarRotuloBaseline('a;drop table')).toMatch(/apenas/);
    expect(validarRotuloBaseline('pós-deploy 2026/12')).toBeNull();
  });

  it('exceção de índice', () => {
    const ok = {
      index_name: 'idx_lancamentos_empresa',
      motivo: 'Uso sazonal',
      justificativa: 'Consultado só no fechamento anual.',
    };
    expect(validarExcecaoIndice(ok)).toEqual({});
    expect(validarExcecaoIndice({ ...ok, index_name: 'Idx Maiúsculo' }).index_name).toBeDefined();
    expect(validarExcecaoIndice({ ...ok, index_name: 'public.idx' }).index_name).toBeDefined();
    expect(validarExcecaoIndice({ ...ok, motivo: 'ab' }).motivo).toBeDefined();
    expect(validarExcecaoIndice({ ...ok, justificativa: 'curta' }).justificativa).toBeDefined();
    expect(
      validarExcecaoIndice({ ...ok, justificativa: 'x'.repeat(1001) }).justificativa
    ).toBeDefined();
  });
});

describe('constantes e formatação', () => {
  it('a lista permitida espelha a função SQL run_observability_rpc', () => {
    expect([...FUNCOES_RPC_PERMITIDAS]).toEqual([
      'monitor_table_bloat',
      'snapshot_table_bloat',
      'refresh_performance_alerts_weekly',
      'sefaz_run_observability_checks',
      'capture_pg_stat_statements_baseline',
      'capture_slow_queries',
    ]);
  });

  it('formata tamanhos', () => {
    expect(formatarKb(512)).toBe('512 KB');
    expect(formatarKb(2048)).toBe('2,0 MB');
    expect(formatarKb(3 * 1024 * 1024)).toBe('3,0 GB');
  });
});
