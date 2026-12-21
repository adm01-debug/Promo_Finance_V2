import { z } from '../_shared/zod.ts';

/**
 * E-162: callback do n8n — ação + payload livre por ação.
 */
const ESQUEMA_EMPRESA_ID = z.string().uuid();

export const schema = z
  .object({
    action: z.enum(['create_task', 'create_alert', 'log']),
    payload: z.record(z.unknown()),
    /** E-179: chave de idempotência opcional; reentrega com o mesmo id não duplica. */
    event_id: z.string().min(1).max(200).optional(),
  })
  .passthrough()
  // Etapa 211: o contrato por acao passa a exigir o campo que o INSERT nao pode
  // dispensar. Sem isso o alerta cai na empresa mais antiga do sistema (trigger
  // com auth.uid() nulo). O create_task deixou de exigir deal_id: a tarefa nasce
  // no modulo proprio (public.tarefas), sem vinculo com o Bitrix24.
  .superRefine((valor, ctx) => {
    if (
      valor.action === 'create_alert' &&
      !ESQUEMA_EMPRESA_ID.safeParse(valor.payload.empresa_id).success
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['payload', 'empresa_id'],
        message: 'Obrigatório em create_alert e deve ser um uuid.',
      });
    }
  });

/** Contrato da função (E-162). */
export const RequestSchema = schema;
