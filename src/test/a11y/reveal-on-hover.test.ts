/**
 * E-094: ação revelada só no hover (`opacity-0 group-hover:opacity-100`) some
 * para quem navega por teclado — o botão recebe foco invisível. Toda linha com
 * `group-hover:opacity-100` — inclusive de grupo nomeado, como
 * `group-hover/item:opacity-100` — precisa também revelar no foco
 * (`group-focus-within[/nome]:opacity-100`, `focus-visible:opacity-100`...).
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '../..');

const REVELA_NO_HOVER = /group-hover(\/[\w-]+)?:opacity-100/;

// Só decoração sem nada focável dentro (nada a revelar para o teclado).
const DECORATIVOS = new Set([
  'components/ui/ux-validator/ReportModal.tsx:116', // véu com ícone sobre a miniatura (div)
  'components/contabilidade/dre-balanco/DreBalancoToolbar.tsx:65', // gradiente pointer-events-none
]);

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.(tsx?|css)$/.test(nome) ? [p] : [];
  });
}

describe('reveal on hover também no foco (E-094)', () => {
  it('a regra pega grupo nomeado e aceita a variante de foco', () => {
    expect(REVELA_NO_HOVER.test('opacity-0 group-hover/item:opacity-100')).toBe(true);
    expect(REVELA_NO_HOVER.test('opacity-0 group-hover:opacity-100')).toBe(true);
    expect(REVELA_NO_HOVER.test('group-hover/row:opacity-50')).toBe(false);
  });

  it('nenhum group-hover[/nome]:opacity-100 sem variante de foco na mesma linha', () => {
    const sobra: string[] = [];
    for (const arquivo of arquivos(SRC)) {
      if (arquivo === __filename) continue;
      readFileSync(arquivo, 'utf8')
        .split('\n')
        .forEach((linha, i) => {
          const local = `${path.relative(SRC, arquivo)}:${i + 1}`;
          if (REVELA_NO_HOVER.test(linha) && !linha.includes('focus') && !DECORATIVOS.has(local)) {
            sobra.push(local);
          }
        });
    }
    expect(sobra).toEqual([]);
  });
});
