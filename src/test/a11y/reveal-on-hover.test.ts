/**
 * E-094: ação revelada só no hover (`opacity-0 group-hover:opacity-100`) some
 * para quem navega por teclado — o botão recebe foco invisível. Toda linha com
 * `group-hover:opacity-100` precisa também revelar no foco
 * (`group-focus-within:opacity-100` ou equivalente com `focus`).
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '../..');

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.(tsx?|css)$/.test(nome) ? [p] : [];
  });
}

describe('reveal on hover também no foco (E-094)', () => {
  it('nenhum group-hover:opacity-100 sem variante de foco na mesma linha', () => {
    const sobra: string[] = [];
    for (const arquivo of arquivos(SRC)) {
      if (arquivo === __filename) continue;
      readFileSync(arquivo, 'utf8')
        .split('\n')
        .forEach((linha, i) => {
          if (linha.includes('group-hover:opacity-100') && !linha.includes('focus')) {
            sobra.push(`${path.relative(SRC, arquivo)}:${i + 1}`);
          }
        });
    }
    expect(sobra).toEqual([]);
  });
});
