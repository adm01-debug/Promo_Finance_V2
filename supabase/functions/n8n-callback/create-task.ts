// Bitrix24 fora do caminho: a acao `create_task` do callback do n8n deixou de
// gravar em `bitrix24_activities` (activity_id/deal_id NOT NULL, zero linhas em
// producao, nenhum consumidor da tabela) e passa a abrir a tarefa no modulo
// proprio (`public.tarefas`, promoTarefas/20261221115000). O nome da acao fica
// igual para o n8n nao mudar junto.
//
// `deal_id` continua aceito e, quando inteiro, vira a referencia do negocio no
// Bitrix (`ref_tipo/ref_id`); a tarefa nasce mesmo sem ele - o fato de negocio
// nao pode se perder por causa de um identificador legado.
export const TIME_ID = 'finance';
export const REF_TIPO = 'n8n_callback';

const PRIORIDADES = new Set(['low', 'medium', 'high', 'urgent']);

function inteiroPositivo(value: unknown): number | null {
  const numero =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

function texto(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Chave da trava de duplicata: a mesma entrega do n8n abre uma tarefa so. */
export function chaveIdempotencia(externalId: string): string {
  return `n8n-callback:${externalId}`;
}

export interface TaskRow {
  sistema: 'finance';
  tipo: 'n8n_task';
  titulo: string;
  descricao: string | null;
  time_id: string;
  status: 'todo';
  prioridade: 'low' | 'medium' | 'high' | 'urgent';
  etiquetas: string[];
  origem_evento: string;
  ref_tipo: string | null;
  ref_id: string | null;
  conclusao: 'manual';
  chave_idempotencia: string;
}

/**
 * Monta a linha de `public.tarefas`. O titulo ja foi validado pelo contrato
 * (`schema.ts`); aqui so resta normalizar o resto. Os identificadores legados
 * (deal_id/order_id) nao cabem em coluna uuid: vao para a descricao, para o
 * negocio do Bitrix continuar rastreavel sem quebrar o insert.
 */
export function montarTaskRow(payload: Record<string, unknown>, externalId: string): TaskRow {
  const titulo = texto(payload.subject) ?? texto(payload.title) ?? 'Tarefa via n8n';
  const prioridade = texto(payload.priority) ?? texto(payload.prioridade) ?? '';
  const dealId = inteiroPositivo(payload.deal_id);
  const orderId = texto(payload.order_id);
  const base = texto(payload.description) ?? texto(payload.message);
  const legado = [
    orderId ? `Pedido: ${orderId}` : null,
    dealId !== null ? `Negocio Bitrix (deal_id): ${dealId}` : null,
  ].filter((linha): linha is string => linha !== null);
  const descricao = [base, ...legado].filter((linha): linha is string => !!linha).join('\n') || null;

  return {
    sistema: 'finance',
    tipo: 'n8n_task',
    titulo,
    descricao,
    time_id: TIME_ID,
    status: 'todo',
    prioridade: PRIORIDADES.has(prioridade)
      ? (prioridade as TaskRow['prioridade'])
      : 'medium',
    etiquetas: ['n8n'],
    origem_evento: 'n8n.callback',
    ref_tipo: REF_TIPO,
    ref_id: null,
    conclusao: 'manual',
    chave_idempotencia: chaveIdempotencia(externalId),
  };
}
