import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z.object({
  empresa_id: z.string().uuid(),
  pfx_base64: z.string().min(100),
  password: z.string().min(1).max(256),
  ambiente: z.enum(['homologacao', 'producao']).default('homologacao'),
  uf: z.string().length(2),
});
