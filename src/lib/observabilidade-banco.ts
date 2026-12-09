/**
 * Regras puras do painel de observabilidade do banco (baseline do
 * pg_stat_statements, métricas de RPC e exceções de índices não utilizados).
 *
 * Sem I/O: tudo aqui recebe linhas já lidas do banco e devolve números/listas,
 * para ser testado sem Supabase. Os painéis em
 * `src/components/admin/telemetry/` só renderizam o resultado.
 */

/**
 * Funções que `public.run_observability_rpc` aceita E consegue executar. A SQL
 * chama `SELECT public.<fn>()` sem argumentos; por isso fica de fora
 * `capture_pg_stat_statements_baseline(p_label text)` (sem default em produção),
 * que tem botão próprio ("Capturar baseline") e passa o rótulo. A Edge Function
 * `observabilidade-banco` valida contra esta mesma lista.
 */
export const FUNCOES_RPC_PERMITIDAS = [
  'monitor_table_bloat',
  'snapshot_table_bloat',
  'refresh_performance_alerts_weekly',
  'sefaz_run_observability_checks',
  'capture_slow_queries',
] as const;

export type FuncaoRpcPermitida = (typeof FUNCOES_RPC_PERMITIDAS)[number];

// ---------------------------------------------------------------------------
// Estatística básica
// ---------------------------------------------------------------------------

/**
 * Percentil por interpolação linear (mesmo critério do `percentile_cont` do
 * Postgres). `p` em 0..100. Sem amostras devolve `null`.
 */
export function percentil(valores: readonly number[], p: number): number | null {
  const ordenados = valores.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (ordenados.length === 0) return null;
  const alvo = Math.min(100, Math.max(0, p));
  const posicao = (alvo / 100) * (ordenados.length - 1);
  const baixo = Math.floor(posicao);
  const alto = Math.ceil(posicao);
  if (baixo === alto) return ordenados[baixo];
  return ordenados[baixo] + (ordenados[alto] - ordenados[baixo]) * (posicao - baixo);
}

/** Fração de falhas (0..1). Sem chamadas é 0, nunca NaN. */
export function taxaErro(total: number, falhas: number): number {
  if (!(total > 0)) return 0;
  return Math.min(1, Math.max(0, falhas / total));
}

/** Variação percentual de `atual` sobre `base`; `null` quando a base é 0/ausente. */
export function deltaPercentual(base: number, atual: number): number | null {
  if (!Number.isFinite(base) || !Number.isFinite(atual) || base <= 0) return null;
  return ((atual - base) / base) * 100;
}

// ---------------------------------------------------------------------------
// Métricas de RPC (public.rpc_observability_metrics)
// ---------------------------------------------------------------------------

export interface MetricaRpc {
  function_name: string;
  duration_ms: number;
  success: boolean;
  error_sqlstate: string | null;
  error_message: string | null;
  called_at: string;
}

export interface FalhaRpc {
  called_at: string;
  error_sqlstate: string | null;
  error_message: string | null;
}

export interface ResumoFuncaoRpc {
  funcao: string;
  chamadas: number;
  falhas: number;
  taxaErro: number;
  p50: number | null;
  p95: number | null;
  maxMs: number | null;
  ultimaChamada: string;
  ultimasFalhas: FalhaRpc[];
}

/**
 * Agrupa as métricas por função. p50/p95 usam só chamadas bem-sucedidas (uma
 * falha rápida não pode "melhorar" a latência); a taxa de erro usa todas.
 * Ordem: maior p95 primeiro, funções sem sucesso por último.
 */
export function resumirMetricasRpc(
  metricas: readonly MetricaRpc[],
  opcoes: { limiteFalhas?: number } = {}
): ResumoFuncaoRpc[] {
  const limiteFalhas = opcoes.limiteFalhas ?? 3;
  const grupos = new Map<string, MetricaRpc[]>();
  for (const m of metricas) {
    const lista = grupos.get(m.function_name);
    if (lista) lista.push(m);
    else grupos.set(m.function_name, [m]);
  }

  const resumos: ResumoFuncaoRpc[] = [];
  for (const [funcao, linhas] of grupos) {
    const sucessos = linhas.filter((l) => l.success).map((l) => Number(l.duration_ms));
    const falhasOrdenadas = linhas
      .filter((l) => !l.success)
      .sort((a, b) => Date.parse(b.called_at) - Date.parse(a.called_at));
    const ultima = linhas.reduce(
      (max, l) => (Date.parse(l.called_at) > Date.parse(max) ? l.called_at : max),
      linhas[0].called_at
    );
    resumos.push({
      funcao,
      chamadas: linhas.length,
      falhas: falhasOrdenadas.length,
      taxaErro: taxaErro(linhas.length, falhasOrdenadas.length),
      p50: percentil(sucessos, 50),
      p95: percentil(sucessos, 95),
      maxMs: sucessos.length ? Math.max(...sucessos) : null,
      ultimaChamada: ultima,
      ultimasFalhas: falhasOrdenadas.slice(0, limiteFalhas).map((f) => ({
        called_at: f.called_at,
        error_sqlstate: f.error_sqlstate,
        error_message: f.error_message,
      })),
    });
  }

  return resumos.sort((a, b) => {
    if (a.p95 === null && b.p95 === null) return a.funcao.localeCompare(b.funcao);
    if (a.p95 === null) return 1;
    if (b.p95 === null) return -1;
    return b.p95 - a.p95;
  });
}

export interface PontoSerieRpc {
  /** Início do balde (ISO). */
  inicio: string;
  chamadas: number;
  falhas: number;
  p95: number | null;
}

/**
 * Série temporal em baldes de `passoHoras`, do mais antigo ao mais novo,
 * cobrindo `[agora - janelaHoras, agora]` — baldes vazios entram com zero para
 * o gráfico não "pular" o intervalo sem chamadas.
 */
export function serieTemporalRpc(
  metricas: readonly MetricaRpc[],
  opcoes: { janelaHoras: number; passoHoras: number; agora?: number }
): PontoSerieRpc[] {
  const { janelaHoras, passoHoras } = opcoes;
  if (!(janelaHoras > 0) || !(passoHoras > 0)) return [];
  const passoMs = passoHoras * 3_600_000;
  const fim = opcoes.agora ?? Date.now();
  const baldes = Math.max(1, Math.ceil(janelaHoras / passoHoras));
  const inicioJanela = fim - baldes * passoMs;

  const duracoes: number[][] = Array.from({ length: baldes }, () => []);
  const chamadas = new Array<number>(baldes).fill(0);
  const falhas = new Array<number>(baldes).fill(0);

  for (const m of metricas) {
    const t = Date.parse(m.called_at);
    if (!Number.isFinite(t) || t < inicioJanela || t > fim) continue;
    const i = Math.min(baldes - 1, Math.floor((t - inicioJanela) / passoMs));
    chamadas[i] += 1;
    if (m.success) duracoes[i].push(Number(m.duration_ms));
    else falhas[i] += 1;
  }

  return duracoes.map((d, i) => ({
    inicio: new Date(inicioJanela + i * passoMs).toISOString(),
    chamadas: chamadas[i],
    falhas: falhas[i],
    p95: percentil(d, 95),
  }));
}

// ---------------------------------------------------------------------------
// Baseline do pg_stat_statements (compare_pg_stat_baseline)
// ---------------------------------------------------------------------------

/** Linha como `compare_pg_stat_baseline` devolve (números podem chegar como string). */
export interface LinhaComparacaoBaseline {
  queryid: number | string | null;
  query: string | null;
  baseline_calls: number | string | null;
  current_calls: number | string | null;
  calls_delta: number | string | null;
  baseline_mean_ms: number | string | null;
  current_mean_ms: number | string | null;
  mean_delta_pct: number | string | null;
  baseline_total_ms: number | string | null;
  current_total_ms: number | string | null;
}

export interface RegressaoQuery {
  queryid: string;
  query: string;
  baselineCalls: number;
  currentCalls: number;
  callsDelta: number;
  baselineMeanMs: number;
  currentMeanMs: number;
  /** Variação do tempo médio, em %. */
  meanDeltaPct: number;
  /** Variação absoluta de chamadas, em %, ou `null` se a base era 0. */
  callsDeltaPct: number | null;
  /** Tempo extra acumulado: (média atual − média base) × chamadas atuais, em ms. */
  impactoMs: number;
}

const num = (v: number | string | null | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Top regressões de uma comparação: só queries que existiam na baseline (média
 * base > 0), com ao menos `minChamadas` execuções agora e piora de
 * `mean_exec_time` ≥ `minDeltaPct`. Ordena pelo impacto em ms acumulados, que
 * evita que uma query rara com +500% passe à frente de uma quente com +80%.
 */
export function rankearRegressoes(
  linhas: readonly LinhaComparacaoBaseline[],
  opcoes: { minChamadas?: number; minDeltaPct?: number; limite?: number } = {}
): RegressaoQuery[] {
  const minChamadas = opcoes.minChamadas ?? 5;
  const minDeltaPct = opcoes.minDeltaPct ?? 20;
  const limite = opcoes.limite ?? 10;

  const regressoes: RegressaoQuery[] = [];
  for (const l of linhas) {
    const baselineMean = num(l.baseline_mean_ms);
    const currentMean = num(l.current_mean_ms);
    const currentCalls = num(l.current_calls);
    const baselineCalls = num(l.baseline_calls);
    if (baselineMean <= 0 || currentCalls < minChamadas) continue;

    const delta =
      l.mean_delta_pct !== null && l.mean_delta_pct !== undefined
        ? num(l.mean_delta_pct)
        : deltaPercentual(baselineMean, currentMean);
    if (delta === null || delta < minDeltaPct) continue;

    regressoes.push({
      queryid: String(l.queryid ?? ''),
      query: l.query ?? '',
      baselineCalls,
      currentCalls,
      callsDelta: num(l.calls_delta),
      baselineMeanMs: baselineMean,
      currentMeanMs: currentMean,
      meanDeltaPct: delta,
      callsDeltaPct: deltaPercentual(baselineCalls, currentCalls),
      impactoMs: (currentMean - baselineMean) * currentCalls,
    });
  }

  return regressoes.sort((a, b) => b.impactoMs - a.impactoMs).slice(0, Math.max(0, limite));
}

/** Rótulo de baseline aceito pela captura: 3–64 caracteres, sem quebra de linha. */
export function validarRotuloBaseline(rotulo: string): string | null {
  const t = rotulo.trim();
  if (t.length < 3) return 'Informe um rótulo com pelo menos 3 caracteres.';
  if (t.length > 64) return 'O rótulo pode ter no máximo 64 caracteres.';
  if (!/^[\p{L}\p{N} _.:\-/]+$/u.test(t)) {
    return 'Use apenas letras, números, espaço e . _ : - /';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Exceções de índices não utilizados (public.indices_uso_excecoes)
// ---------------------------------------------------------------------------

const NOME_INDICE = /^[a-z_][a-z0-9_$]{0,62}$/;

export interface ErrosExcecaoIndice {
  index_name?: string;
  motivo?: string;
  justificativa?: string;
}

/** Valida o formulário de exceção; objeto vazio = válido. */
export function validarExcecaoIndice(entrada: {
  index_name: string;
  motivo: string;
  justificativa: string;
}): ErrosExcecaoIndice {
  const erros: ErrosExcecaoIndice = {};
  if (!NOME_INDICE.test(entrada.index_name.trim())) {
    erros.index_name = 'Nome de índice inválido (minúsculas, números e _, até 63 caracteres).';
  }
  if (entrada.motivo.trim().length < 3) erros.motivo = 'Informe o motivo (mín. 3 caracteres).';
  else if (entrada.motivo.trim().length > 120) erros.motivo = 'Motivo: máximo 120 caracteres.';
  if (entrada.justificativa.trim().length < 10) {
    erros.justificativa = 'Explique a justificativa (mín. 10 caracteres).';
  } else if (entrada.justificativa.trim().length > 1000) {
    erros.justificativa = 'Justificativa: máximo 1000 caracteres.';
  }
  return erros;
}

export function formatarKb(kb: number): string {
  if (kb >= 1024 * 1024) return `${(kb / 1024 / 1024).toFixed(1).replace('.', ',')} GB`;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1).replace('.', ',')} MB`;
  return `${Math.round(kb)} KB`;
}
