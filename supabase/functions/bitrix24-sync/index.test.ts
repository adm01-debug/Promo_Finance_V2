/**
 * Etapa 066: o token do Bitrix24 é da empresa do chamador.
 *
 * A leitura filtra por `empresa_id`, o token renovado nasce com empresa e o
 * fallback para BITRIX24_ACCESS_TOKEN do env deixou de existir.
 */
import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';

const FONTE = await Deno.readTextFile(
  new URL('./index.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
);

Deno.test('066: não lê mais BITRIX24_ACCESS_TOKEN do env', () => {
  assertEquals(FONTE.includes('BITRIX24_ACCESS_TOKEN'), false);
});

Deno.test('066: getValidToken recebe e filtra a empresa', () => {
  assertEquals(FONTE.includes('async function getValidToken(supabase: any, empresaId: string)'), true);
  const trecho = FONTE.slice(FONTE.indexOf('async function getValidToken'));
  assertEquals(trecho.slice(0, 500).includes(".eq('empresa_id', empresaId)"), true);
  assertEquals(trecho.slice(0, 500).includes('.maybeSingle()'), true);
  assertEquals(trecho.slice(0, 500).includes(".order('created_at'"), false);
});

Deno.test('066: token renovado guarda a empresa', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function refreshOAuthToken'));
  const inicio = trecho.indexOf("from('bitrix_oauth_tokens').insert({");
  const insert = trecho.slice(inicio, trecho.indexOf('});', inicio));
  assertEquals(insert.includes('empresa_id: empresaId'), true);
});

Deno.test('066: sem token da empresa falha com mensagem explícita', () => {
  assertEquals(
    FONTE.includes('Bitrix24 não conectado para esta empresa — conecte a integração'),
    true
  );
});

Deno.test('066: handler resolve a empresa antes de buscar o token', () => {
  const posResolve = FONTE.indexOf('const empresaId = await resolverEmpresaDoUsuario(supabase, user.id)');
  const posToken = FONTE.indexOf('const accessToken = await getValidToken(supabase, empresaId)');
  assertEquals(posResolve > -1, true);
  assertEquals(posResolve < posToken, true);
});