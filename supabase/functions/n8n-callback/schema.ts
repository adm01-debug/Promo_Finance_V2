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
  // Etapas 210 e 211: o contrato por ação passa a exigir o campo que o INSERT
  // não pode dispensar. Sem isso o n8n recebia 500 (deal_id NOT NULL) ou o
  // alerta caía na empresa mais antiga do sistema (trigger com auth.uid() nulo).
  .superRefine((valor, ctx) => {
    if (valor.action === 'create_task' && !Number.isInteger(valor.payload.deal_id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['payload', 'deal_id'],
        message: 'Obrigatório em create_task e deve ser um inteiro.',
      });
    }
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
