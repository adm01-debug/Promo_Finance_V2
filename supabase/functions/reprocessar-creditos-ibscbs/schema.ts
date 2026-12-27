import { z } from '../_shared/zod.ts';

/** Quantas notas processar por invocação — o cron roda várias vezes até drenar. */
const LOTE_PADRAO = 200;

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  limite: z.coerce.number().int().positive().catch(LOTE_PADRAO),
  empresa_id: z.string().uuid().optional(),
});
