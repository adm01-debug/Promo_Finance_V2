/**
 * Etapas 063 e 064: o token do Bling é da empresa do chamador.
 *
 * O callback grava com `empresa_id` via upsert (nunca apaga a linha de outra
 * empresa) e recusa sem vínculo antes de qualquer escrita; a leitura da
 * credencial filtra por `empresa_id` e não cai no token de outra empresa.
 */
import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';

const FONTE = await Deno.readTextFile(
  new URL('./index.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
);

Deno.test('063: callback não apaga tokens de outras empresas', () => {
  assertEquals(FONTE.includes("neq('id', '00000000-0000-0000-0000-000000000000')"), false);
  assertEquals(FONTE.includes(".delete().neq('id'"), false);
});

Deno.test('063: callback grava com empresa_id via upsert por empresa_id', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function handleOAuthCallback'));
  assertEquals(trecho.includes('empresa_id: empresaId'), true);
  assertEquals(trecho.includes("{ onConflict: 'empresa_id' }"), true);
});

Deno.test('063: callback valida a resposta do Bling antes de escrever', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function handleOAuthCallback'));
  const posValida = trecho.indexOf("typeof tokenData.expires_in !== 'number'");
  const posUpsert = trecho.indexOf('.upsert(');
  assertEquals(posValida > -1, true);
  assertEquals(posValida < posUpsert, true);
});

Deno.test('063/064: empresa do chamador é resolvida antes de qualquer escrita em bling_tokens', () => {
  const posResolve = FONTE.indexOf('await resolverEmpresaDoUsuario(adminClient, userId)');
  const posLeitura = FONTE.indexOf(".eq('empresa_id', empresaId)");
  const posEscrita = FONTE.indexOf('.upsert(');
  const posRevogacao = FONTE.indexOf('handleTokenRevocation(adminClient, empresaId');
  assertEquals(posResolve > -1, true);
  assertEquals(posResolve < posEscrita, true);
  assertEquals(posResolve < posRevogacao, true);
  // a leitura pode estar antes (handleTokenRevocation) mas precisa ser sempre escopada
  assertEquals(posLeitura > -1, true);
});

Deno.test('064: leitura de credencial não pega o token mais recente de qualquer empresa', () => {
  assertEquals(FONTE.includes(".order('created_at', { ascending: false }).limit(1)"), false);
  const trecho = FONTE.slice(FONTE.indexOf('async function getValidAccessToken'));
  assertEquals(trecho.slice(0, 400).includes(".eq('empresa_id', empresaId)"), true);
  assertEquals(trecho.slice(0, 400).includes('.maybeSingle()'), true);
});

Deno.test('064: 401 de integração não conectada é por empresa', () => {
  assertEquals(FONTE.includes('Token Bling não configurado para esta empresa'), true);
});