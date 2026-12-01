import { z } from '../_shared/zod.ts';

/**
 * E-167: corpo do `sso-logout`. O app envia `{ provider_id, return_origin }`
 * (src/hooks/AuthProvider.tsx, src/components/auth/SloFailureBanner.tsx).
 * `.passthrough()`: campo extra não quebra cliente antigo.
 */
export const RequestSchema = z
  .object({
    provider_id: z.string().trim().min(1),
    return_origin: z.string().url().optional(),
  })
  .passthrough();

export type RequestSsoLogout = z.infer<typeof RequestSchema>;
