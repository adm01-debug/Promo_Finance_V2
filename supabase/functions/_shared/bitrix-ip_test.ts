import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { mascararCnpj, semQuebraDeLinha } from './bitrix-ip.ts';

Deno.test('mascara cnpj mantendo so os dois ultimos digitos', () => {
  assertEquals(mascararCnpj('12.345.678/0001-95'), 'CNPJ ***95');
});

Deno.test('cnpj invalido vira rotulo, nunca ecoa o original', () => {
  assertEquals(mascararCnpj('123'), 'cnpj não informado');
  assertEquals(mascararCnpj(null), 'cnpj não informado');
});

Deno.test('quebra de linha some para nao vazar bloco extra no campo', () => {
  assertEquals(semQuebraDeLinha(' a\nb\tc '), 'a b c');
  assertEquals(semQuebraDeLinha(undefined), '');
});
