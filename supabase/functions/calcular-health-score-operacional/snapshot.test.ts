import { assertEquals, assertRejects } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { gravarNotaDoDia, notaDaSemanaAnterior } from './snapshot.ts';

const AGORA = new Date('2026-12-31T07:00:00Z');

/** Cliente que anota as chamadas e devolve `lida` na leitura e `erro` na escrita. */
function cliente(lida: unknown, erro: { message: string } | null = null) {
  const chamadas: Array<[string, ...unknown[]]> = [];
  const q: Record<string, unknown> = {};
  let escrita = false;
  for (const nome of ['select', 'eq', 'gte', 'lte', 'order', 'limit', 'maybeSingle']) {
    q[nome] = (...a: unknown[]) => (chamadas.push([nome, ...a]), q);
  }
  for (const nome of ['insert', 'update', 'upsert']) {
    q[nome] = (...a: unknown[]) => ((escrita = true), chamadas.push([nome, ...a]), q);
  }
  q.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve(escrita ? { data: null, error: erro } : { data: lida, error: null }).then(ok);
  return { client: { from: () => q } as unknown as SupabaseClient, chamadas };
}
const nomes = (c: Array<[string, ...unknown[]]>) => c.map(([n]) => n);

Deno.test('primeira nota do dia: insere', async () => {
  const { client, chamadas } = cliente(null);
  await gravarNotaDoDia(client, 'e1', { score_total: 80 }, AGORA);
  assertEquals(chamadas.find(([n]) => n === 'insert')?.[1], {
    score_total: 80,
    empresa_id: 'e1',
    snapshot_data: '2026-12-31',
  });
  assertEquals(nomes(chamadas).includes('upsert'), false);
});

Deno.test('recalculada no mesmo dia: atualiza a mesma linha', async () => {
  const { client, chamadas } = cliente({ id: 'n1' });
  await gravarNotaDoDia(client, 'e1', { score_total: 81 }, AGORA);
  assertEquals(nomes(chamadas).includes('insert'), false);
  assertEquals(chamadas.at(-1), ['eq', 'id', 'n1']);
});

Deno.test('recusa do banco não passa calada', async () => {
  const { client } = cliente(null, { message: 'recusado' });
  await assertRejects(() => gravarNotaDoDia(client, 'e1', {}, AGORA), Error, 'recusado');
});

Deno.test('tendência olha de 7 a 14 dias atrás', async () => {
  const { client, chamadas } = cliente({ score_total: 78 });
  assertEquals(await notaDaSemanaAnterior(client, 'e1', AGORA), 78);
  assertEquals(chamadas.find(([n]) => n === 'lte')?.[2], '2026-12-24T07:00:00.000Z');
  assertEquals(chamadas.find(([n]) => n === 'gte')?.[2], '2026-12-17T07:00:00.000Z');
});
