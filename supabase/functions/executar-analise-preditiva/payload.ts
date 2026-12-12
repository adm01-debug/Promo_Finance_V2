/**
 * Payload gravado em `public.historico_score_saude` pela função
 * `executar-analise-preditiva`.
 *
 * A tabela só tem `empresa_id`, `score`, `data_calculo`, `detalhes` e
 * `created_at`. O insert antigo mandava `indicadores` e `observacoes`, colunas
 * que não existem: o PostgREST respondia 400 (PGRST204) e o score histórico
 * nunca era gravado — o erro caía no `log.error` e a análise seguia como se
 * tivesse salvado.
 */

export interface ScoreHistoricoEntrada {
  empresaId: string;
  score: number;
  indicadores?: Record<string, unknown> | null;
  resumoExecutivo?: string | null;
  dataCalculo?: string;
}

export function montarScoreHistorico(d: ScoreHistoricoEntrada) {
  return {
    empresa_id: d.empresaId,
    score: d.score,
    data_calculo: d.dataCalculo ?? new Date().toISOString().slice(0, 10),
    detalhes: {
      indicadores: d.indicadores ?? null,
      resumo_executivo: d.resumoExecutivo ?? null,
    },
  };
}
