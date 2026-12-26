import { describe, expect, it, vi } from 'vitest';

const init = vi.hoisted(() => vi.fn());
vi.mock('@sentry/react', () => ({ init, getClient: () => ({}) }));

/** Opções passadas ao init, com módulo (e teto por aba) novos a cada chamada. */
async function carregarInicializado() {
  vi.resetModules();
  const mod = await import('../error-tracking');
  mod.initSentry('https://k@o1.ingest.sentry.io/1', 'production');
  return { opts: init.mock.calls.at(-1)![0] };
}

describe('itens obrigatórios de privacidade do Sentry', () => {
  it('1: código de link público sai de url, trilha, transação, span e texto livre', async () => {
    const opts = (await carregarInicializado()).opts;
    const evento = JSON.stringify([
      opts.beforeSend({
        message: `falhou em https://app.local/portal/segredo123?x=1`,
        transaction: '/portal/segredo123',
        request: { url: 'https://app.local/portal/segredo123' },
        breadcrumbs: [{ category: 'navigation', data: { from: '/portal/segredo123', to: '/' } }],
        contexts: { r: { rota: '/portal/segredo123' } },
      }),
      opts.beforeSendSpan({
        name: '/portal/segredo123',
        attributes: { 'url.full': 'https://app.local/portal/segredo123' },
      }),
    ]);
    expect(evento).not.toContain('segredo123');
    expect(evento).toContain('/portal/[codigo]');
  });

  it('2 e 3: spans sem user.* além do id e sem rótulo; clique sem rótulo', async () => {
    const opts = (await carregarInicializado()).opts;
    const span = opts.beforeSendSpan({
      name: 'body > button[aria-label="Ver Ana"][title="Ana"]',
      attributes: {
        'user.id': 'u1',
        'user.email': 'ana@x.com',
        'user.name': 'Ana',
        'ui.element.alt': 'Ana',
        alvo: 'img[alt="Ana"] > input[name="Ana"]',
      },
    }) as { name: string; attributes: Record<string, unknown> };
    expect(span.name).toBe('body > button');
    expect(span.attributes).toEqual({ 'user.id': 'u1', alvo: 'img > input' });
    const clique = opts.beforeBreadcrumb({
      category: 'ui.click',
      message: 'div > button[type="button"][aria-label="Excluir Ana"]',
    }) as { message: string };
    expect(clique.message).toBe('div > button[type="button"]');
  });

  it('5 e 6: linha do Postgres, arquivo do Storage, Referer e query não saem', async () => {
    const opts = (await carregarInicializado()).opts;
    const saida = opts.beforeSend({
      message: 'Failing row contains (1, Ana Souza, (x), 10).',
      exception: {
        values: [
          {
            value:
              'GET https://p.supabase.co/storage/v1/object/sign/docs/u1/holerite-ana.pdf?token=abc ' +
              'e "Contrato Ana Souza.pdf" e pasta/u1/RG Ana.jpg e foto_ana.png',
          },
        ],
      },
      request: { url: 'https://app.local/x?nome=Ana', headers: { referer: 'https://a/x?n=Ana' } },
    });
    const texto = JSON.stringify(saida);
    for (const dado of ['Ana', 'ana', 'token=abc', 'referer', '?']) {
      expect(texto).not.toContain(dado);
    }
    expect(texto).toContain('/storage/v1/object/sign/docs/[arquivo]');
  });

  it('4 e 7: nada de extra sai e campo secreto em contexts é ocultado', async () => {
    const { opts } = await carregarInicializado();
    const saida = opts.beforeSend({
      extra: { __serialized__: { code: '1', details: 'Ana' }, token: 'abc' },
      contexts: { c: { access_token: 'abc', Senha: 'x', password: 'y', ok: 'z' } },
    }) as Record<string, unknown>;
    expect(saida.extra).toBeUndefined();
    expect(saida.contexts).toEqual({
      c: { access_token: '[oculto]', Senha: '[oculto]', password: '[oculto]', ok: 'z' },
    });
  });

  it('8: o teto por aba vale também para captureMessage', async () => {
    const opts = (await carregarInicializado()).opts;
    const igual = () => opts.beforeSend({ message: 'edge:fn:network' });
    expect([igual(), igual()].every(Boolean)).toBe(true);
    expect(igual()).toBeNull();
    let enviadas = 2;
    for (let i = 0; i < 40; i += 1) if (opts.beforeSend({ message: `m${i}` })) enviadas += 1;
    expect(enviadas).toBe(20);
  });
});
