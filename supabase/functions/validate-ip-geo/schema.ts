import { z } from '../_shared/zod.ts';

// max(254): limite prático de RFC 5321 — evita gravar strings arbitrariamente
// grandes em auth_logs.metadata.email_informado (endpoint pré-login, sem auth).
export const RequestSchema = z
  .object({
    email: z.string().email().max(254).optional(),
    session_id: z.string().uuid().optional(),
  })
  .partial();
