import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    userId: z.string().uuid(),
    email: z.string().email(),
    browser: z.string(),
    os: z.string(),
    deviceType: z.string(),
    timestamp: z.string(),
  })
  .passthrough();
