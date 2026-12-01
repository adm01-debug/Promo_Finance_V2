/** E-161: o próprio harness precisa ser confiável — senão o teste verde mente. */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { authenticateWebhook } from '../webhook-auth.ts';
import { fakeEnv, fakeSupabase, invoke, rpcsWebhook, signHmac } from './contract-harness.ts';

Deno.test('harness: fakeSupabase filtra, atualiza e registra as chamadas', async () => {
  const banco = fakeSupabase({
    tabelas: {
      contas: [
        { id: 'a', status: 'aberta' },
        { id: 'b', status: 'paga' },
      ],
    },
  });
  const { data } = await banco.client.from('contas').select('*').eq('status', 'aberta');
  assertEquals(data, [{ id: 'a', status: 'aberta' }]);
  await banco.client.from('contas').update({ status: 'paga' }).eq('id', 'a').neq('status', 'paga');
  assertEquals(
    banco.tabelas.contas.map((c) => c.status),
    ['paga', 'paga']
  );
  const unica = await banco.client.from('contas').select('*').eq('id', 'zzz').single();
  assertEquals(unica.error?.code, 'PGRST116');
  assertEquals(banco.de('contas', 'update')[0].filtros, [
    ['id', 'eq', 'a'],
    ['status', 'neq', 'paga'],
  ]);
});

Deno.test(
  'harness: insert em coluna única devolve 23505 (base do anti-replay de nonce)',
  async () => {
    const banco = fakeSupabase({ unicos: { webhook_nonce: ['source', 'nonce'] } });
    const linha = { source: 'bling', nonce: 'n-1' };
    assertEquals((await banco.client.from('webhook_nonce').insert(linha)).error, null);
    assertEquals((await banco.client.from('webhook_nonce').insert(linha)).error?.code, '23505');
  }
);

Deno.test('harness: rpcsWebhook devolve already_processed depois do sucesso', async () => {
  const banco = fakeSupabase({ rpc: rpcsWebhook() });
  const args = { p_source: 'asaas', p_external_id: 'evt-1' };
  const primeiro = await banco.client.rpc('webhook_claim', args);
  await banco.client.rpc('webhook_mark_success', { p_id: primeiro.data[0].id });
  const segundo = await banco.client.rpc('webhook_claim', args);
  assertEquals(segundo.data[0].already_processed, true);
});

Deno.test('harness: signHmac produz assinatura aceita por authenticateWebhook', async () => {
  const banco = fakeSupabase({
    tabelas: { integration_secrets: [{ chave: 'bling_webhook_secret', valor: 's3gr3d0' }] },
  });
  const corpo = '{"event":"x"}';
  const req = new Request('http://localhost/fn', {
    method: 'POST',
    headers: await signHmac('s3gr3d0', corpo, 'bling'),
    body: corpo,
  });
  const r = await authenticateWebhook(banco.client, {
    provider: 'bling',
    req,
    rawBody: corpo,
    corsHeaders: {},
  });
  assert(r.ok, 'assinatura do harness rejeitada');
});

Deno.test('harness: fakeEnv.instalar restaura Deno.env.get', () => {
  const original = Deno.env.get;
  const restaurar = fakeEnv({ HARNESS_X: 'sim' }).instalar();
  assertEquals(Deno.env.get('HARNESS_X'), 'sim');
  restaurar();
  assertEquals(Deno.env.get, original);
});

Deno.test('harness: invoke lê corpo JSON, texto cru e vazio', async () => {
  const json = await invoke(() => Response.json({ ok: 1 }));
  assertEquals(json.corpo, { ok: 1 });
  const texto = await invoke(() => new Response('oi'));
  assertEquals(texto.corpo, 'oi');
  const vazio = await invoke(() => new Response(null, { status: 204 }));
  assertEquals(vazio.corpo, null);
});
