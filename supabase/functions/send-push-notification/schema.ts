import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    userId: z.string().uuid().optional(),
    title: z.string().min(1),
    body: z.string().min(1),
    icon: z.string().optional(),
    badge: z.string().optional(),
    tag: z.string().optional(),
    data: z.record(z.any()).optional(),
    prioridade: z.enum(['baixa', 'media', 'alta', 'critica']).optional(),
  })
  .passthrough();
