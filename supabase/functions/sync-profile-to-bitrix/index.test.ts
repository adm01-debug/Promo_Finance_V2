/**
 * Substituto nativo de `sync-profile-to-bitrix`: nada mais sai para o Bitrix24.
 * O telefone e o avatar ja sao salvos em `profiles` pela tela; esta funcao
 * normaliza o telefone, persiste o patch e registra auditoria em `audit_logs`.
 */
import { assert, assertFalse, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const FONTE = await Deno.readTextFile(
  new URL('./index.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
);

Deno.test('sync-profile: nao depende mais do Bitrix24', () => {
  for (
    const proibido of [
      'BITRIX24_',
      'bitrix_oauth_tokens',
      'bitrixCall',
      'crm.contact',
      'bitrix_not_configured',
      'bitrix_contact_not_found',
      'respostaIntegracaoDesativada',
      'UF_CRM_AVATAR_URL',
    ]
  ) {
    assertFalse(FONTE.includes(proibido), `ainda referencia ${proibido}`);
  }
});

Deno.test('sync-profile: persiste telefone e avatar em profiles', () => {
  assert(FONTE.includes("admin.from('profiles').update(patch).eq('id', user.id)"));
  assert(
    FONTE.includes(
      'const patch: Record<string, unknown> = { telefone: telefoneNorm, avatar_url: avatarUrl };'
    )
  );
  assert(FONTE.includes('function normalizePhone'));
});

Deno.test('sync-profile: registra a alteracao em audit_logs com o proprio usuario', () => {
  const trecho = FONTE.slice(FONTE.indexOf("admin.from('audit_logs').insert"));
  assert(trecho.includes("table_name: 'profiles'"));
  assert(trecho.includes('record_id: user.id'));
  assert(trecho.includes('saved_fields: savedFields'));
});

Deno.test('sync-profile: mantem o contrato de nada a sincronizar', () => {
  assert(
    FONTE.includes("return res({ ok: true, skipped: true, reason: 'nothing_to_sync' });")
  );
  assert(FONTE.includes('saved_fields: savedFields,'));
});

Deno.test('sync-profile: leitura falha vira 500 antes de decidir nada_to_sync', () => {
  const posRead = FONTE.indexOf("return res({ ok: false, error: 'profile_read_failed' }, 500)");
  const posSkip = FONTE.indexOf("reason: 'nothing_to_sync'");
  assertEquals(posRead > -1, true);
  assertEquals(posRead < posSkip, true);
});