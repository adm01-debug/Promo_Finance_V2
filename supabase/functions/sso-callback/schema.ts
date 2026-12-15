import { z } from '../_shared/zod.ts';

/**
 * E-167: entradas do `sso-callback`.
 *
 * - `SamlFinalizeSchema`: POST `{ kind: 'saml-finalize', provider_id }` que o
 *   app envia após o broker SAML (src/hooks/AuthProvider.tsx).
 * - `OidcCallbackSchema`: `code`/`state`/`verifier` do retorno do IdP (query,
 *   form-urlencoded ou JSON). `verifier` pode faltar aqui: a exigência de PKCE
 *   depende do que o initiate registrou e é checada adiante no handler.
 */
export const SamlFinalizeSchema = z
  .object({
    kind: z.enum(['saml-finalize', 'saml_finalize']),
    provider_id: z.string().trim().min(1),
  })
  .passthrough();

export const OidcCallbackSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
  verifier: z.string().nullable(),
});

/** Contrato da função para o registry (E-163): o ramo JSON é o SAML finalize. */
export const RequestSchema = SamlFinalizeSchema;
