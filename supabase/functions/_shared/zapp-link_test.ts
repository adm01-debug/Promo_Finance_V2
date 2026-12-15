import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { buildZappConversaUrl, normalizarTelefoneZapp } from './zapp-link.ts';

Deno.test('zapp-link: telefone celular com mascara vira 55 + DDD + numero', () => {
  assertEquals(normalizarTelefoneZapp('(11) 99999-9999'), '5511999999999');
});

Deno.test('zapp-link: telefone fixo de 10 digitos nao ganha nono digito inventado', () => {
  // Antes o link saia como `559` + DDD + numero (prefixo 559 nao existe).
  assertEquals(normalizarTelefoneZapp('(11) 3333-4444'), '551133334444');
});

Deno.test('zapp-link: numero que ja traz o DDI nao recebe 55 duas vezes', () => {
  assertEquals(normalizarTelefoneZapp('5511999999999'), '5511999999999');
  assertEquals(normalizarTelefoneZapp('+55 11 99999-9999'), '5511999999999');
});

Deno.test('zapp-link: telefone incompleto nao gera chave', () => {
  assertEquals(normalizarTelefoneZapp('9999-9999'), null);
  assertEquals(normalizarTelefoneZapp(''), null);
  assertEquals(normalizarTelefoneZapp(null), null);
});

Deno.test('zapp-link: conversa leva o destino, a origem e o texto', () => {
  const url = buildZappConversaUrl('11999999999', { texto: 'Ola, tudo bem?', ref: 'conta-123' });
  assertEquals(
    url,
    'https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511999999999&origem=finance&ref=conta-123&texto=Ola%2C+tudo+bem%3F'
  );
});

Deno.test('zapp-link: sem telefone valido nao ha link', () => {
  assertEquals(buildZappConversaUrl('1234', { texto: 'oi' }), null);
});

Deno.test('zapp-link: ZAPP_URL sobrepoe o endereco de producao', () => {
  const anterior = Deno.env.get('ZAPP_URL');
  Deno.env.set('ZAPP_URL', 'https://zapp.homologacao.exemplo/');
  try {
    assertEquals(
      buildZappConversaUrl('11999999999'),
      'https://zapp.homologacao.exemplo/?view=inbox&telefone=5511999999999&origem=finance'
    );
  } finally {
    if (anterior === undefined) Deno.env.delete('ZAPP_URL');
    else Deno.env.set('ZAPP_URL', anterior);
  }
});
