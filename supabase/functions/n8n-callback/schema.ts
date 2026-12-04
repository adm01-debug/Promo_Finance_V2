import { z } from '../_shared/zod.ts';

/**
 * E-162: callback do n8n — ação + payload livre por ação.
 */
export const schema = z
  .object({
    action: z.enum(['create_task', 'create_alert', 'log']),
    payload: z.record(z.unknown()),
    /** E-179: chave de idempotência opcional; reentrega com o mesmo id não duplica. */
    event_id: z.string().min(1).max(200).optional(),
  })
  .passthrough();

/** Contrato da função (E-162). */
export const RequestSchema = schema;
