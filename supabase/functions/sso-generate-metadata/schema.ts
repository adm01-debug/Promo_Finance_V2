import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({ tipo: z.enum(['oidc', 'saml']), nome: z.string().optional() })
  .passthrough();
