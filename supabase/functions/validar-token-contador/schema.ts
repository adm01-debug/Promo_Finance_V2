import { z } from '../_shared/zod.ts';

/**
 * E-162: token de convite do contador (JWT assinado).
 */
export const _TokenSchema = z.object({ token: z.string().min(10) });

/** Contrato da função (E-162). */
export const RequestSchema = _TokenSchema;
