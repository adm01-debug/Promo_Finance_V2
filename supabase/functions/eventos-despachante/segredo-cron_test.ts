import { assertEquals } from 'jsr:@std/assert@1';
import { resolverSegredoCron } from './segredo-cron.ts';

Deno.test('segredo do cron: variável de ambiente tem precedência e evita o banco', async () => {
  let leu = false;
  const segredo = await resolverSegredoCron('do-ambiente', async () => {
    leu = true;
    return { valor: 'do-banco' };
  });
  assertEquals(segredo, 'do-ambiente');
  assertEquals(leu, false);
});

Deno.test('segredo do cron: sem env usa o valor de integration_secrets', async () => {
  assertEquals(await resolverSegredoCron(undefined, async () => ({ valor: 'do-banco' })), 'do-banco');
});

Deno.test('segredo do cron: linha ausente ou valor vazio continua sem segredo', async () => {
  assertEquals(await resolverSegredoCron(undefined, () => Promise.resolve(null)), undefined);
  assertEquals(await resolverSegredoCron(undefined, () => Promise.resolve({ valor: '' })), undefined);
});

Deno.test('segredo do cron: erro de leitura não derruba a Edge', async () => {
  const segredo = await resolverSegredoCron(undefined, async () => {
    throw new Error('permission denied');
  });
  assertEquals(segredo, undefined);
});
