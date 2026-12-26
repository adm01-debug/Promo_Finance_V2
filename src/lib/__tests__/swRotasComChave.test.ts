import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const raiz = resolve(__dirname, '../../..');
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), 'utf-8');

function respondePeloCache(caminho: string) {
  const ouvintes: Record<string, (evento: unknown) => void> = {};
  const self = {
    addEventListener: (tipo: string, fn: (evento: unknown) => void) => (ouvintes[tipo] = fn),
    location: { origin: 'https://app.teste', hostname: 'app.teste' },
  };
  const rede = () => Promise.resolve({ ok: false });
  const caches = { match: () => Promise.resolve(undefined) };
  new Function('self', 'caches', 'fetch', 'clients', 'console', ler('public/sw.js'))(
    self,
    caches,
    rede,
    {},
    { log: () => {} }
  );
  const respondWith = vi.fn();
  ouvintes.fetch({
    request: {
      url: `https://app.teste${caminho}`,
      method: 'GET',
      mode: 'navigate',
      headers: new Headers(),
    },
    respondWith,
  });
  return respondWith.mock.calls.length > 0;
}

describe('service worker não guarda endereço com chave de acesso', () => {
  it.each(['/portal/abc', '/contador/abc', '/convite/abc'])('%s passa direto', (caminho) => {
    expect(respondePeloCache(caminho)).toBe(false);
  });

  it.each(['/dashboard', '/contadores'])('%s segue no cache offline', (caminho) => {
    expect(respondePeloCache(caminho)).toBe(true);
  });
});

describe('sistema interno fora dos buscadores', () => {
  it('robots.txt bloqueia tudo e index.html pede noindex', () => {
    expect(ler('public/robots.txt').trim()).toBe('User-agent: *\nDisallow: /');
    expect(ler('index.html')).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(ler('index.html')).not.toContain('lovable.dev');
  });
});
