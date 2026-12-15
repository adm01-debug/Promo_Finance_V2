/**
 * Regras de negócio das sessões de conciliação (`sessoes_conciliacao`).
 *
 * Uma sessão agrupa uma rodada de conciliação em lote (importação de extrato +
 * aceite automático) de uma conta bancária: período coberto, status e total de
 * transações conciliadas. Funções puras, sem I/O.
 */
import { toISOLocal } from '@/lib/formatters';

export const STATUS_SESSAO = ['aberta', 'finalizada', 'cancelada'] as const;
export type StatusSessao = (typeof STATUS_SESSAO)[number];

export const ROTULO_STATUS_SESSAO: Record<StatusSessao, string> = {
  aberta: 'Aberta',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
};

export function isStatusSessao(valor: unknown): valor is StatusSessao {
  return typeof valor === 'string' && (STATUS_SESSAO as readonly string[]).includes(valor);
}

/** Rótulo em PT-BR; status fora do vocabulário aparece como veio do banco. */
export function rotuloStatusSessao(status: string | null | undefined): string {
  if (!status) return 'Sem status';
  return isStatusSessao(status) ? ROTULO_STATUS_SESSAO[status] : status;
}

const TRANSICOES: Record<StatusSessao, readonly StatusSessao[]> = {
  aberta: ['finalizada', 'cancelada'],
  finalizada: [],
  cancelada: [],
};

/** Só uma sessão aberta pode ser fechada; finalizada/cancelada são terminais. */
export function transicaoSessaoValida(de: string, para: StatusSessao): boolean {
  return isStatusSessao(de) && TRANSICOES[de].includes(para);
}

export interface PeriodoSessao {
  inicio: string | null;
  fim: string | null;
}

/** Menor e maior data (YYYY-MM-DD) entre as datas informadas; ignora inválidas. */
export function periodoDasDatas(
  datas: ReadonlyArray<Date | string | null | undefined>
): PeriodoSessao {
  const iso: string[] = [];
  for (const d of datas) {
    if (d instanceof Date) {
      if (!Number.isNaN(d.getTime())) iso.push(toISOLocal(d));
    } else if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) {
      iso.push(d.slice(0, 10));
    }
  }
  if (iso.length === 0) return { inicio: null, fim: null };
  iso.sort();
  return { inicio: iso[0], fim: iso[iso.length - 1] };
}

export interface NovaSessaoInput {
  empresaId: string;
  contaBancariaId: string;
  datas: ReadonlyArray<Date | string | null | undefined>;
}

export interface NovaSessaoPayload {
  empresa_id: string;
  conta_bancaria_id: string;
  periodo_inicio: string | null;
  periodo_fim: string | null;
  status: StatusSessao;
  total_conciliados: number;
}

/** Payload de abertura: sessão `aberta` com total zerado e o período do extrato. */
export function montarNovaSessao(input: NovaSessaoInput): NovaSessaoPayload {
  const { inicio, fim } = periodoDasDatas(input.datas);
  return {
    empresa_id: input.empresaId,
    conta_bancaria_id: input.contaBancariaId,
    periodo_inicio: inicio,
    periodo_fim: fim,
    status: 'aberta',
    total_conciliados: 0,
  };
}

/** Total inteiro e não negativo; qualquer valor inválido vira 0. */
export function normalizarTotalConciliados(total: number | null | undefined): number {
  if (typeof total !== 'number' || !Number.isFinite(total)) return 0;
  return Math.max(0, Math.trunc(total));
}

export interface FechamentoSessaoPayload {
  status: StatusSessao;
  total_conciliados: number;
}

/**
 * Fechamento: `finalizada` com o total efetivamente persistido, ou `cancelada`
 * quando o lote falhou antes de concluir.
 */
export function montarFechamentoSessao(params: {
  totalConciliados: number;
  falhou?: boolean;
}): FechamentoSessaoPayload {
  return {
    status: params.falhou ? 'cancelada' : 'finalizada',
    total_conciliados: normalizarTotalConciliados(params.totalConciliados),
  };
}

export interface TransacaoDaSessao {
  conciliada: boolean | null;
  valor: number;
  compensacao_valor?: number | null;
  conciliacao_parcial?: boolean | null;
}

/** "Desfazer" só faz sentido para transação efetivamente conciliada. */
export function podeDesfazerConciliacao(transacao: Pick<TransacaoDaSessao, 'conciliada'>): boolean {
  return transacao.conciliada === true;
}

export interface ResumoConciliadasSessao {
  quantidade: number;
  valorTotal: number;
  comAjuste: number;
  parciais: number;
}

/** Totais das conciliações listadas no detalhe da sessão. */
export function resumirConciliadasDaSessao(
  transacoes: ReadonlyArray<TransacaoDaSessao>
): ResumoConciliadasSessao {
  const conciliadas = transacoes.filter((t) => t.conciliada === true);
  return {
    quantidade: conciliadas.length,
    valorTotal: conciliadas.reduce((soma, t) => soma + Math.abs(t.valor), 0),
    comAjuste: conciliadas.filter((t) => (t.compensacao_valor ?? 0) !== 0).length,
    parciais: conciliadas.filter((t) => t.conciliacao_parcial === true).length,
  };
}
