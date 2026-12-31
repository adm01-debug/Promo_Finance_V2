import { assertEquals, assertThrows } from 'jsr:@std/assert@1';
import { aliquotasDoAno, textoAliquotas } from './cronograma-ibs-cbs.ts';

Deno.test('2027 usa a CBS fixada pelo Senado, já com o desconto de 0,1 ponto', () => {
  assertEquals(aliquotasDoAno(2027), { cbs: 10.4, ibs: 0.1 });
  assertEquals(aliquotasDoAno(2033), { cbs: 10.5, ibs: 17.7 });
  assertThrows(() => aliquotasDoAno(2034));
});

Deno.test('o PDF mostra "~" só no que ainda é estimativa', () => {
  assertEquals(textoAliquotas(2027), 'CBS 10,4% + IBS 0,1%');
  assertEquals(textoAliquotas(2029), 'CBS ~10,5% + IBS ~1,77%');
});
