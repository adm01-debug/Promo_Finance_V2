import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    anomaliaId: z.string().uuid(),
    evento: z.enum(['confirmada', 'falso_positivo', 'parecer', 'reaberta']),
  })
  .passthrough();
