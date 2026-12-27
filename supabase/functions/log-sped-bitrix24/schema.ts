import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    empresaId: z.string().trim().min(1),
    empresaNome: z.string().trim().min(1),
    tipo: z.enum(['ECF', 'ECD']),
    anoCalendario: z.union([z.string().trim().min(1), z.number().min(1)]),
    status: z.enum(['gerado', 'bloqueado', 'transmitido']),
  })
  .passthrough();
