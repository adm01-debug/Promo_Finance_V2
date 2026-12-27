import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { lerPulso } from './pulso.ts';

const AGORA = '2026-12-27T15:00:00Z';
const rotina = (ultima_boa: string | null, pausada = false) => ({
  nome: 'agendador',
  limite_minutos: 10,
  pausada,
  ultima_boa,
});
const banco =
  (corpo: unknown, status = 200): typeof fetch =>
  () =>
    Promise.resolve(new Response(JSON.stringify(corpo), { status }));
const ler = (f: typeof fetch) => lerPulso('http://x', 'anon', f);

Deno.test('banco responde e a rotina está em dia', async () => {
  const p = await ler(banco({ agora: AGORA, rotinas: [rotina('2026-12-27T14:55:00Z')] }));
  assertEquals([p.banco, p.agora, p.atrasada], ['operational', AGORA, false]);
});

Deno.test(
  'rotina além do limite conta como atrasada; pausada e sem primeira ronda, não',
  async () => {
    const atrasada = async (r: unknown) =>
      (await ler(banco({ agora: AGORA, rotinas: [r] }))).atrasada;
    assertEquals(await atrasada(rotina('2026-12-27T14:49:00Z')), true);
    assertEquals(await atrasada(rotina('2026-12-27T14:49:00Z', true)), false);
    assertEquals(await atrasada(rotina(null)), false);
    assertEquals(await atrasada({ ...rotina(null), ultima_tentativa: AGORA }), true);
  }
);

Deno.test('banco fora do ar, sem resposta ou resposta estranha é queda', async () => {
  assertEquals((await ler(banco({}, 503))).banco, 'outage');
  assertEquals((await ler(() => Promise.reject(new Error('sem rede')))).banco, 'outage');
  assertEquals((await ler(banco({}))).banco, 'outage');
});

Deno.test('leitura ainda não instalada no banco só degrada', async () => {
  assertEquals((await ler(banco({}, 404))).banco, 'degraded');
});

Deno.test('usa a chave anônima, nunca a de serviço', async () => {
  let cabecalhos = new Headers();
  await ler((_u, init) => {
    cabecalhos = new Headers(init?.headers);
    return banco({ agora: AGORA, rotinas: [] })('');
  });
  assertEquals([cabecalhos.get('apikey'), cabecalhos.get('authorization')], ['anon', null]);
});
