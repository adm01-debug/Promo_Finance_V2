import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    sourceRef: z.string().optional(),
    filterName: z.string().min(1),
    title: z.string().min(1),
    body: z.string(),
    channels: z.object({
      inapp: z.boolean().optional(),
      email: z.boolean().optional(),
      push: z.boolean().optional(),
    }),
    metadata: z.record(z.any()).optional(),
    url: z.string().optional(),
  })
  .passthrough();
