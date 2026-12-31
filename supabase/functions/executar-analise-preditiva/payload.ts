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

// deno-lint-ignore no-explicit-any
type DaIa = Record<string, any>;

const prazoPadrao = () => new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

/** Linha de `public.alertas_preditivos`, só com as colunas que a tabela tem. */
export function montarAlertaPreditivo(empresaId: string, a: DaIa, analiseId?: string) {
  // A tela de inadimplência filtra por `inadimplencia`.
  const tipo =
    a.tipo === 'inadimplencia_provavel' ? 'inadimplencia' : a.tipo || 'tendencia_negativa';
  return {
    empresa_id: empresaId,
    tipo,
    titulo: a.titulo || 'Alerta preditivo',
    descricao: a.descricao,
    probabilidade: a.probabilidade,
    valor_estimado: a.impacto_estimado,
    data_prevista: a.data_previsao || prazoPadrao(),
    status: 'pendente',
    metadata: {
      prioridade: a.prioridade || 'media',
      sugestoes: a.sugestoes ?? [],
      analise_preditiva_id: analiseId ?? null,
    },
  };
}

/** Linha de `public.recomendacoes_metas_ia`. */
export function montarRecomendacaoMeta(empresaId: string, r: DaIa) {
  const tipo = r.tipo_meta || 'receita';
  const valor = Number(r.valor_sugerido);
  const sugerido = Number.isFinite(valor)
    ? `: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)}`
    : '';
  return {
    empresa_id: empresaId,
    tipo,
    titulo: `Meta de ${tipo} sugerida${sugerido}`,
    descricao: r.justificativa,
  };
}
