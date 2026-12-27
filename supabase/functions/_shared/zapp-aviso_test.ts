import { assertEquals, assertMatch } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { conferirAssinatura } from './promo-tarefas/assinatura.ts';
import { avisarNoZapp } from './zapp-aviso.ts';

const AVISO = { titulo: 'Rotina\nparada', texto: 'Veja no painel.', problema: 'cron:x:critical' };

async function com(env: Record<string, string>, resposta: () => Promise<Response>) {
  const nomes = ['ZAPP_AVISO_SEGREDO', 'ZAPP_AVISO_EMAIL'];
  const antes = nomes.map((n) => [n, Deno.env.get(n)] as const);
  for (const n of nomes) env[n] ? Deno.env.set(n, env[n]) : Deno.env.delete(n);
  const chamadas: { url: string; init: RequestInit }[] = [];
  try {
    const r = await avisarNoZapp(AVISO, (url, init) => {
      chamadas.push({ url: String(url), init: init! });
      return resposta();
    });
    return { r, chamadas };
  } finally {
    for (const [n, v] of antes) v === undefined ? Deno.env.delete(n) : Deno.env.set(n, v);
  }
}
const http = (status: number) => () => Promise.resolve(new Response('{}', { status }));

const LIGADO = { ZAPP_AVISO_SEGREDO: 's3gredo', ZAPP_AVISO_EMAIL: 'quem.recebe@teste.invalid' };

Deno.test('sem o segredo ou sem o destino, o canal fica desligado e nada é chamado', async () => {
  for (const falta of ['ZAPP_AVISO_SEGREDO', 'ZAPP_AVISO_EMAIL'] as const) {
    const { r, chamadas } = await com({ ...LIGADO, [falta]: '' }, http(200));
    assertEquals([r, chamadas.length], ['desligado', 0]);
  }
});

Deno.test(
  'vai ao chat interno, assinado, para quem está na configuração, com uma chave por dia',
  async () => {
    const { r, chamadas } = await com(LIGADO, http(200));
    assertEquals(r, 'enviado');
    const { url, init } = chamadas[0];
    assertMatch(url, /\/functions\/v1\/aviso-sistema$/);
    const h = new Headers(init.headers);
    assertEquals(h.get('x-sistema'), 'finance');
    const corpo = String(init.body);
    assertEquals(
      await conferirAssinatura({
        segredos: ['s3gredo'],
        timestamp: h.get('x-timestamp'),
        assinatura: h.get('x-webhook-signature'),
        corpo,
      }),
      { ok: true }
    );
    const c = JSON.parse(corpo);
    assertEquals(
      [c.titulo, c.destinatario],
      ['Rotina parada', { email: 'quem.recebe@teste.invalid' }]
    );
    assertMatch(c.chave_de_repeticao, /^finance:cron:x:critical:\d{4}-\d{2}-\d{2}$/);
  }
);

Deno.test('recusa, porta fora do ar e falta de rede contam como não enviado', async () => {
  for (const s of [401, 422, 503]) assertEquals((await com(LIGADO, http(s))).r, 'erro');
  assertEquals((await com(LIGADO, () => Promise.reject(new Error('sem rede')))).r, 'erro');
});
