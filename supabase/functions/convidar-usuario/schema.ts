import { z } from '../_shared/zod.ts';

/**
 * E-162: convite administrativo de usuário.
 */
export const PapelSchema = z.enum(['admin', 'financeiro', 'operacional', 'visualizador']);

export const ConviteSchema = z
  .object({
    email: z.string().trim().email().max(255),
    role: PapelSchema,
  })
  .strict();

/** Contrato da função (E-162). */
export const RequestSchema = ConviteSchema;
