import { assertEquals } from 'jsr:@std/assert@1';
import { normalizarSplit } from './split.ts';

Deno.test('sem split informado segue sem split', () => {
  assertEquals(normalizarSplit(undefined), { ok: true, split: undefined });
  assertEquals(normalizarSplit(null), { ok: true, split: undefined });
  assertEquals(normalizarSplit([]), { ok: true, split: undefined });
});

Deno.test('split válido é repassado com walletId aparado', () => {
  assertEquals(normalizarSplit([{ walletId: ' abc ', percentualValue: 30 }]), {
    ok: true,
    split: [{ walletId: 'abc', percentualValue: 30 }],
  });
});

Deno.test('rejeita carteira vazia, percentual fora de (0,100] e soma acima de 100', () => {
  assertEquals(normalizarSplit([{ walletId: '', percentualValue: 10 }]).ok, false);
  assertEquals(normalizarSplit([{ walletId: 'a', percentualValue: 0 }]).ok, false);
  assertEquals(normalizarSplit([{ walletId: 'a', percentualValue: 101 }]).ok, false);
  assertEquals(normalizarSplit([{ walletId: 'a', percentualValue: 'x' }]).ok, false);
  assertEquals(
    normalizarSplit([
      { walletId: 'a', percentualValue: 60 },
      { walletId: 'b', percentualValue: 50 },
    ]).ok,
    false
  );
  assertEquals(normalizarSplit('nope').ok, false);
});

Deno.test('soma exatamente 100 é aceita', () => {
  assertEquals(
    normalizarSplit([
      { walletId: 'a', percentualValue: 60 },
      { walletId: 'b', percentualValue: 40 },
    ]).ok,
    true
  );
});
