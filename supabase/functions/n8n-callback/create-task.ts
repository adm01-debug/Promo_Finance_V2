// Etapa 210: `bitrix24_activities` exige activity_id e deal_id NOT NULL
// (src/integrations/supabase/types.ts:2964). O create_task montava o insert com
// `deal_id: payload.deal_id as number` e sem activity_id: quando o fluxo do n8n
// não mandava o campo, o `undefined` saía do payload, o PostgREST devolvia
// NOT NULL violation e a task nunca era criada.

export interface TaskRow {
  activity_type: 'task';
  subject: string;
  order_id: string | null;
  activity_id: number;
  deal_id: number;
  [coluna: string]: unknown;
}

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

export function montarTaskRow(payload: Record<string, unknown>): TaskRow {
  const activityId = inteiroPositivo(payload.activity_id);
  if (activityId === null) {
    throw new Error('create_task: activity_id inteiro e obrigatorio');
  }
  const dealId = inteiroPositivo(payload.deal_id);
  if (dealId === null) {
    throw new Error('create_task: deal_id inteiro e obrigatorio');
  }
  return {
    activity_type: 'task',
    subject: texto(payload.subject) ?? texto(payload.title) ?? 'Task via n8n',
    order_id: texto(payload.order_id),
    activity_id: activityId,
    deal_id: dealId,
  };
}
