/**
 * Regras puras da seção "Manutenção" do banco (limpeza diária, partições
 * antigas e backfill de empresa_id). O que é destrutivo exige confirmação
 * digitada; as RPCs repetem a mesma checagem no banco.
 */

export const PALAVRA_CONFIRMA_BACKFILL = 'APLICAR';

export interface ParticaoPreview {
  particao: string;
  limite_superior: string | null;
  tamanho_bytes: number;
  sera_removida: boolean;
}

export interface LinhaBackfill {
  tabela: string;
  estrategia: string;
  registros_ajustados: number;
  pendentes: number;
}

/** Remoção de partições só libera quando o nome digitado é exatamente o da tabela. */
export function confirmacaoDropValida(tabela: string, digitado: string): boolean {
  return tabela.length > 0 && digitado.trim() === tabela;
}

export function confirmacaoBackfillValida(digitado: string): boolean {
  return digitado.trim() === PALAVRA_CONFIRMA_BACKFILL;
}

export function retencaoMesesValida(meses: number): boolean {
  return Number.isInteger(meses) && meses >= 1 && meses <= 240;
}

export interface ResumoPreviewParticoes {
  total: number;
  removiveis: number;
  mantidas: number;
  bytesLiberados: number;
}

export function resumirPreviewParticoes(
  linhas: readonly ParticaoPreview[]
): ResumoPreviewParticoes {
  const removiveis = linhas.filter((l) => l.sera_removida);
  return {
    total: linhas.length,
    removiveis: removiveis.length,
    mantidas: linhas.length - removiveis.length,
    bytesLiberados: removiveis.reduce((soma, l) => soma + (l.tamanho_bytes || 0), 0),
  };
}

export interface ResumoBackfill {
  tabelasAnalisadas: number;
  registrosAjustaveis: number;
  pendentes: number;
  /** Tabelas puladas porque há mais de uma empresa (sem como inferir empresa_id). */
  puladasMultiplasEmpresas: number;
  tabelasComPendencia: string[];
}

export function resumirBackfill(linhas: readonly LinhaBackfill[]): ResumoBackfill {
  return {
    tabelasAnalisadas: linhas.length,
    registrosAjustaveis: linhas.reduce((s, l) => s + l.registros_ajustados, 0),
    pendentes: linhas.reduce((s, l) => s + l.pendentes, 0),
    puladasMultiplasEmpresas: linhas.filter((l) => l.estrategia === 'skip:multiplas_empresas')
      .length,
    tabelasComPendencia: linhas.filter((l) => l.pendentes > 0).map((l) => l.tabela),
  };
}

/** Só vale a pena mostrar tabela com algo a ajustar ou pendente. */
export function linhasRelevantesBackfill(linhas: readonly LinhaBackfill[]): LinhaBackfill[] {
  return linhas
    .filter((l) => l.registros_ajustados > 0 || l.pendentes > 0)
    .sort((a, b) => b.pendentes - a.pendentes || a.tabela.localeCompare(b.tabela, 'pt-BR'));
}

/** Resultado de `run_daily_cleanup()` gravado em cron_job_logs.result. */
export interface ResultadoLimpeza {
  tokens_deleted?: number;
  login_attempts_deleted?: number;
}

export interface LogManutencao {
  id: string;
  job_name: string;
  executed_at: string;
  duration_ms: number | null;
  success: boolean | null;
  error_message: string | null;
  result: unknown;
}

export const JOBS_MANUTENCAO = [
  'daily_cleanup',
  'admin_drop_old_partitions',
  'admin_backfill_empresa_id',
] as const;

export const ROTULO_JOB: Record<string, string> = {
  daily_cleanup: 'Limpeza diária',
  admin_drop_old_partitions: 'Remoção de partições',
  admin_backfill_empresa_id: 'Backfill de empresa',
};

/** Linhas removidas pela limpeza diária (soma de tokens + tentativas de login). */
export function linhasRemovidasLimpeza(result: unknown): number | null {
  if (!result || typeof result !== 'object') return null;
  const r = result as ResultadoLimpeza;
  const t = typeof r.tokens_deleted === 'number' ? r.tokens_deleted : null;
  const l = typeof r.login_attempts_deleted === 'number' ? r.login_attempts_deleted : null;
  if (t === null && l === null) return null;
  return (t ?? 0) + (l ?? 0);
}

/** Resumo em uma linha do que o log registrou. */
export function descreverLogManutencao(log: LogManutencao): string {
  if (log.success === false) return log.error_message ?? 'Falhou sem mensagem de erro';
  const r = (log.result && typeof log.result === 'object' ? log.result : {}) as Record<
    string,
    unknown
  >;
  switch (log.job_name) {
    case 'daily_cleanup': {
      const n = linhasRemovidasLimpeza(log.result);
      return n === null ? 'Concluída' : `${n} linha(s) removida(s)`;
    }
    case 'admin_drop_old_partitions': {
      const n = typeof r.dropped_count === 'number' ? r.dropped_count : 0;
      return `${n} partição(ões) removida(s) de ${String(r.table ?? 'tabela')}`;
    }
    case 'admin_backfill_empresa_id': {
      const tabelas = Array.isArray(r.tabelas) ? (r.tabelas as LinhaBackfill[]) : [];
      return `${resumirBackfill(tabelas).registrosAjustaveis} registro(s) ajustado(s)`;
    }
    default:
      return 'Concluída';
  }
}

/**
 * `supabaseDyn.rpc` rejeita com `{ message: string }`, não com `Error`
 * (src/lib/supabase-dynamic.ts): checar só `instanceof Error` perderia o motivo.
 */
export function mensagemDeErro(erro: unknown, padrao = 'Erro desconhecido.'): string {
  if (erro instanceof Error && erro.message) return erro.message;
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const m = (erro as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return padrao;
}
