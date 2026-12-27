import { z } from '../_shared/zod.ts';

const ESCOPOS_PERMITIDOS = ['read', 'write', 'admin', 'finance', 'tax'] as const;

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    action: z.literal('create'),
    empresa_id: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    scopes: z.array(z.enum(ESCOPOS_PERMITIDOS)).min(1).max(ESCOPOS_PERMITIDOS.length),
    expires_at: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
  .superRefine((payload, ctx) => {
    if (payload.expires_at && Date.parse(payload.expires_at) <= Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expires_at'],
        message: 'A expiração deve estar no futuro.',
      });
    }
  });
