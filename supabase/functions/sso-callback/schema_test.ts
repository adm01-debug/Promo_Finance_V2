import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { OidcCallbackSchema, SamlFinalizeSchema } from './schema.ts';

Deno.test('sso-callback schema: SAML finalize exige provider_id não vazio (E-167)', () => {
  assertEquals(
    SamlFinalizeSchema.safeParse({ kind: 'saml-finalize', provider_id: 'p' }).success,
    true
  );
  assertEquals(
    SamlFinalizeSchema.safeParse({ kind: 'saml_finalize', provider_id: 'p' }).success,
    true
  );
  assertEquals(
    SamlFinalizeSchema.safeParse({ kind: 'saml-finalize', provider_id: '  ' }).success,
    false
  );
  assertEquals(SamlFinalizeSchema.safeParse({ kind: 'saml-finalize' }).success, false);
  assertEquals(SamlFinalizeSchema.safeParse(null).success, false);
});

Deno.test('sso-callback schema: OIDC exige code e state; verifier é checado adiante', () => {
  assertEquals(
    OidcCallbackSchema.safeParse({ code: 'c', state: 's', verifier: null }).success,
    true
  );
  assertEquals(
    OidcCallbackSchema.safeParse({ code: 'c', state: 's', verifier: 'v' }).success,
    true
  );
  assertEquals(
    OidcCallbackSchema.safeParse({ code: null, state: 's', verifier: null }).success,
    false
  );
  assertEquals(
    OidcCallbackSchema.safeParse({ code: 'c', state: '', verifier: null }).success,
    false
  );
});
