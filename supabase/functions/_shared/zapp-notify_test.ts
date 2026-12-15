import { assertEquals } from 'jsr:@std/assert@1';
import { enviarRecadoZapp } from './zapp-notify.ts';

type Chamada = { url: string; init: RequestInit };

function preparar(env: Record<string, string | undefined>) {
  const nomes = ['ZAPP_NOTIFY_URL', 'ZAPP_NOTIFY_SECRET', 'ZAPP_NOTIFY_TO'];
  const antes = new Map(nomes.map((n) => [n, Deno.env.get(n)]));
  for (const n of nomes) {
    const v = env[n];
    if (v === undefined) Deno.env.delete(n);
    else Deno.env.set(n, v);
  }
  return () => {
    for (const [n, v] of antes) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  };
}

const BASE = {
  ZAPP_NOTIFY_URL: 'https://zapp.example/functions/v1/zapp-notify',
  ZAPP_NOTIFY_SECRET: 'segredo-do-zapp',
  ZAPP_NOTIFY_TO: '5511999999999',
};

function resposta(status: number, corpo = '{}'): Response {
  return new Response(corpo, { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.test('sem URL o recado fica desligado e não chama o Zapp', async () => {
  const restaurar = preparar({ ...BASE, ZAPP_NOTIFY_URL: undefined });
  let chamou = false;
  try {
    const r = await enviarRecadoZapp({
      texto: 'oi',
      fetchImpl: (() => {
        chamou = true;
        return Promise.resolve(resposta(200));
      }) as unknown as typeof fetch,
    });
    assertEquals(r, 'desligado');
    assertEquals(chamou, false);
  } finally {
    restaurar();
  }
});

Deno.test('sem segredo o recado fica desligado e não chama o Zapp', async () => {
  const restaurar = preparar({ ...BASE, ZAPP_NOTIFY_SECRET: undefined });
  let chamou = false;
  try {
    const r = await enviarRecadoZapp({
      texto: 'oi',
      fetchImpl: (() => {
        chamou = true;
        return Promise.resolve(resposta(200));
      }) as unknown as typeof fetch,
    });
    assertEquals(r, 'desligado');
    assertEquals(chamou, false);
  } finally {
    restaurar();
  }
});

Deno.test('sem destino (nem padrão nem explícito) o recado fica desligado', async () => {
  const restaurar = preparar({ ...BASE, ZAPP_NOTIFY_TO: undefined });
  try {
    assertEquals(await enviarRecadoZapp({ texto: 'oi' }), 'desligado');
  } finally {
    restaurar();
  }
});

Deno.test('texto vazio não vira request', async () => {
  const restaurar = preparar(BASE);
  try {
    assertEquals(await enviarRecadoZapp({ texto: '   ' }), 'desligado');
  } finally {
    restaurar();
  }
});

Deno.test('manda POST com segredo no header e {to,text} no corpo', async () => {
  const restaurar = preparar(BASE);
  const chamadas: Chamada[] = [];
  try {
    const r = await enviarRecadoZapp({
      texto: '*Análise Tributária* — PDF: https://x/y.pdf',
      fetchImpl: ((url: string, init: RequestInit) => {
        chamadas.push({ url, init });
        return Promise.resolve(resposta(200));
      }) as unknown as typeof fetch,
    });
    assertEquals(r, 'enviado');
    assertEquals(chamadas.length, 1);
    assertEquals(chamadas[0].url, 'https://zapp.example/functions/v1/zapp-notify');
    assertEquals(chamadas[0].init.method, 'POST');
    const headers = chamadas[0].init.headers as Record<string, string>;
    assertEquals(headers['x-zapp-notify-secret'], 'segredo-do-zapp');
    assertEquals(headers['Content-Type'], 'application/json');
    assertEquals(JSON.parse(String(chamadas[0].init.body)), {
      to: '5511999999999',
      text: '*Análise Tributária* — PDF: https://x/y.pdf',
    });
  } finally {
    restaurar();
  }
});

Deno.test('destino explícito vence o padrão (grupo de trabalho)', async () => {
  const restaurar = preparar(BASE);
  const chamadas: Chamada[] = [];
  try {
    await enviarRecadoZapp({
      texto: 'oi',
      destino: '120363000000000000@g.us',
      fetchImpl: ((url: string, init: RequestInit) => {
        chamadas.push({ url, init });
        return Promise.resolve(resposta(202, '{"message_id":"m1"}'));
      }) as unknown as typeof fetch,
    });
    assertEquals(JSON.parse(String(chamadas[0].init.body)).to, '120363000000000000@g.us');
  } finally {
    restaurar();
  }
});

Deno.test('barra final da URL não aparece no endpoint chamado', async () => {
  const restaurar = preparar({ ...BASE, ZAPP_NOTIFY_URL: 'https://zapp.example/zapp-notify//' });
  const chamadas: Chamada[] = [];
  try {
    await enviarRecadoZapp({
      texto: 'oi',
      fetchImpl: ((url: string, init: RequestInit) => {
        chamadas.push({ url, init });
        return Promise.resolve(resposta(200));
      }) as unknown as typeof fetch,
    });
    assertEquals(chamadas[0].url, 'https://zapp.example/zapp-notify');
  } finally {
    restaurar();
  }
});

Deno.test('5xx do Zapp vira erro sem lançar', async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: 'oi',
      fetchImpl: (() =>
        Promise.resolve(
          resposta(503, '{"error":"zapp_notify_nao_configurado"}')
        )) as unknown as typeof fetch,
    });
    assertEquals(r, 'erro');
  } finally {
    restaurar();
  }
});

Deno.test('queda de rede vira erro sem lançar', async () => {
  const restaurar = preparar(BASE);
  try {
    const r = await enviarRecadoZapp({
      texto: 'oi',
      fetchImpl: (() => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch,
    });
    assertEquals(r, 'erro');
  } finally {
    restaurar();
  }
});
