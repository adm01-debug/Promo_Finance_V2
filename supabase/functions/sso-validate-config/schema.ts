import { z } from '../_shared/zod.ts';

/** Contrato da função (E-162). */
export const RequestSchema = z
  .object({
    tipo: z.enum(['oidc', 'saml']),
    discovery_url: z.string().url().optional().nullable(),
    metadata_xml: z.string().optional().nullable(),
    metadata_url: z.string().url().optional().nullable(),
    sso_url: z.string().url().optional().nullable(),
    x509_cert: z.string().optional().nullable(),
  })
  .passthrough();
