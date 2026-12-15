/**
 * N-191 — manifesto instalável: Chrome/Android exige ícones PNG 192 e 512 e
 * um maskable dedicado; o arquivo declarado precisa existir com o tamanho
 * declarado.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const PUBLIC = path.resolve(import.meta.dirname, '../../public');

interface Icon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

const manifest = JSON.parse(readFileSync(path.join(PUBLIC, 'manifest.json'), 'utf8')) as {
  icons: Icon[];
};

/** Largura/altura lidas do cabeçalho IHDR do PNG. */
function pngSize(file: string) {
  const buf = readFileSync(path.join(PUBLIC, file));
  expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG');
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

describe('public/manifest.json (N-191)', () => {
  const pngs = manifest.icons.filter((i) => i.type === 'image/png');

  it.each(['192x192', '512x512'])('declara PNG %s para "any"', (size) => {
    expect(pngs.some((i) => i.sizes === size && (i.purpose ?? 'any') === 'any')).toBe(true);
  });

  it('tem um PNG 512 maskable dedicado (não o SVG com cantos)', () => {
    const maskable = manifest.icons.filter((i) => i.purpose?.split(' ').includes('maskable'));
    expect(maskable).toHaveLength(1);
    expect(maskable[0]).toMatchObject({ type: 'image/png', sizes: '512x512' });
  });

  it.each(pngs.map((i) => [i.src, i.sizes]))('%s existe com o tamanho declarado', (src, sizes) => {
    expect(pngSize(src.replace(/^\//, ''))).toBe(sizes);
  });
});
