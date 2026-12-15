// Fila genérica `public.webhook_events` (herdada de integração anterior).
//
// Colunas: event_type, raw_payload, processed, processed_at, error_message,
// received_at e `lalamove_order_id` (nome legado: guarda a referência externa
// do pedido, quando houver). Não há empresa_id: a RLS é por papel global
// (leitura admin/financeiro; update admin/financeiro; delete admin).
//
// Nenhuma edge consome essa fila, então "reprocessar" aqui é mudar o estado
// da linha — marcar como processada ou reabri-la para quem for consumi-la.

export interface EventoWebhook {
  id: string;
  event_type: string;
  lalamove_order_id: string | null;
  raw_payload: unknown;
  processed: boolean | null;
  processed_at: string | null;
  error_message: string | null;
  received_at: string;
}

export type SituacaoFiltro = 'todos' | 'pendentes' | 'processados' | 'com_erro';
export type SituacaoEvento = 'pendente' | 'processado' | 'com_erro';

export interface FiltroEventos {
  tipo: string; // 'todos' ou o event_type
  situacao: SituacaoFiltro;
}

export const TIPO_TODOS = 'todos';

export interface CondicoesEventos {
  tipo?: string;
  processed?: boolean;
  comErro?: boolean;
}

/** Traduz o filtro da tela em condições simples para a consulta. */
export function condicoesDoFiltro(filtro: FiltroEventos): CondicoesEventos {
  const c: CondicoesEventos = {};
  if (filtro.tipo !== TIPO_TODOS && filtro.tipo) c.tipo = filtro.tipo;
  if (filtro.situacao === 'pendentes') c.processed = false;
  if (filtro.situacao === 'processados') c.processed = true;
  if (filtro.situacao === 'com_erro') c.comErro = true;
  return c;
}

export function situacaoDoEvento(
  e: Pick<EventoWebhook, 'processed' | 'error_message'>
): SituacaoEvento {
  if (e.error_message && !e.processed) return 'com_erro';
  return e.processed ? 'processado' : 'pendente';
}

export const ROTULO_SITUACAO: Record<SituacaoEvento, string> = {
  pendente: 'Pendente',
  processado: 'Processado',
  com_erro: 'Com erro',
};

export function tiposDistintos(eventos: readonly Pick<EventoWebhook, 'event_type'>[]): string[] {
  return [...new Set(eventos.map((e) => e.event_type).filter(Boolean))].sort();
}

const CHAVE_SENSIVEL = /token|secret|senha|password|authorization|api[_-]?key|credential/i;
export const MASCARA = '••••••';

/** Copia o payload trocando valores de chaves sensíveis, em qualquer nível. */
export function mascararPayload(valor: unknown, profundidade = 0): unknown {
  if (profundidade > 20) return valor;
  if (Array.isArray(valor)) return valor.map((v) => mascararPayload(v, profundidade + 1));
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>).map(([k, v]) => [
        k,
        CHAVE_SENSIVEL.test(k) ? MASCARA : mascararPayload(v, profundidade + 1),
      ])
    );
  }
  return valor;
}

export const LIMITE_PAYLOAD = 6000;

/** JSON indentado, com segredos mascarados e corte em LIMITE_PAYLOAD. */
export function formatarPayload(payload: unknown, limite: number = LIMITE_PAYLOAD): string {
  let texto: string;
  try {
    texto = JSON.stringify(mascararPayload(payload), null, 2) ?? 'null';
  } catch {
    return '(payload não serializável)';
  }
  return texto.length > limite ? `${texto.slice(0, limite)}\n… (cortado)` : texto;
}

export type AcaoProcessamento = 'processar' | 'reabrir';

export interface AtualizacaoProcessamento {
  processed: boolean;
  processed_at: string | null;
  error_message: null;
}

/** Campos gravados ao marcar como processado ou reabrir (limpa o erro antigo). */
export function atualizacaoDeProcessamento(
  acao: AcaoProcessamento,
  agora: Date = new Date()
): AtualizacaoProcessamento {
  return acao === 'processar'
    ? { processed: true, processed_at: agora.toISOString(), error_message: null }
    : { processed: false, processed_at: null, error_message: null };
}
