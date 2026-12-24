/**
 * N-194 - a pagina offline tem que ser servida de verdade.
 * public/offline.html existia e nenhum arquivo a referenciava; guarda contra
 * o regresso (alguem troca o fallback de volta para a shell "/").
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../../..');
const sw = readFileSync(resolve(raiz, 'public/sw.js'), 'utf-8');

describe('service worker serve a pagina offline (N-194)', () => {
  it('pre-cacheia /offline.html nos assets estaticos', () => {
    const bloco = sw.match(/const STATIC_ASSETS = \[([\s\S]*?)\];/)?.[1] ?? '';
    expect(bloco).toContain("'/offline.html'");
  });

  it('usa a pagina offline como fallback de navegacao', () => {
    expect(sw).toContain("const OFFLINE_URL = '/offline.html'");
    expect(sw).toMatch(/caches\.match\(OFFLINE_URL\)/);
  });

  it('o arquivo da pagina offline existe no bundle publico', () => {
    const html = readFileSync(resolve(raiz, 'public/offline.html'), 'utf-8');
    expect(html).toContain('Promo Finance');
    expect(html.length).toBeGreaterThan(500);
  });
});
