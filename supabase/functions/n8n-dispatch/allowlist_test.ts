import { assertEquals } from 'jsr:@std/assert@1';
import { hostPermitido, filtrarCabecalhos, OPCOES_REDIRECT } from './index.ts';

const LISTA = 'n8n.promobrindes.com.br, automacoes.local';

Deno.test('host permitido aceita o subdominio e o host exato', () => {
  assertEquals(hostPermitido('https://n8n.promobrindes.com.br/webhook/abc', LISTA), true);
  assertEquals(hostPermitido('https://automacoes.local/hook', LISTA), true);
});

Deno.test('host fora da lista e recusado', () => {
  assertEquals(hostPermitido('https://evil.example.com/coletar', LISTA), false);
  assertEquals(hostPermitido('https://n8n.promobrindes.com.br.evil.com/x', LISTA), false);
});

Deno.test('sem allowlist configurada falha fechado', () => {
  assertEquals(hostPermitido('https://n8n.promobrindes.com.br/x', undefined), false);
  assertEquals(hostPermitido('https://n8n.promobrindes.com.br/x', '  ,  '), false);
});

Deno.test('protocolo diferente de https e url invalida sao recusados', () => {
  assertEquals(hostPermitido('http://n8n.promobrindes.com.br/x', LISTA), false);
  assertEquals(hostPermitido('nao e url', LISTA), false);
});

Deno.test('filtrarCabecalhos descarta cabecalhos fora da lista', () => {
  assertEquals(
    filtrarCabecalhos({ 'X-Webhook-Token': 't', Authorization: 'Bearer segredo', 'x-outro': 'v' }),
    { 'X-Webhook-Token': 't' }
  );
  assertEquals(filtrarCabecalhos(null), {});
});

Deno.test('porta fora da 443 e credencial na url sao recusadas', () => {
  assertEquals(hostPermitido('https://n8n.promobrindes.com.br:8443/x', LISTA), false);
  assertEquals(hostPermitido('https://n8n.promobrindes.com.br:443/x', LISTA), true);
  assertEquals(hostPermitido('https://user:senha@n8n.promobrindes.com.br/x', LISTA), false);
});

Deno.test(
  'redirecionamento e cortado, nao seguido (allowlist nao pode ser contornada por 302)',
  () => {
    assertEquals(OPCOES_REDIRECT, 'error');
  }
);
