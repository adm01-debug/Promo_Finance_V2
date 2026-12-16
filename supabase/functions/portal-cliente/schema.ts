import { z } from '../_shared/zod.ts';

/**
 * CP-14: link p?blico do cliente final. O token ? opaco (64 chars em
 * `portal_cliente_tokens.token`), n?o ? JWT ? a fun??o confere o registro.
 */
export const PortalTokenSchema = z.object({
  token: z.string().trim().min(10).max(64),
});

/** Contrato da fun??o. */
export const RequestSchema = PortalTokenSchema;
