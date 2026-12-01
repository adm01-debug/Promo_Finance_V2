/**
 * N-052 - sob contraste alto do sistema (prefers-contrast: more) os tokens do
 * shell (fundo, texto, bordas, sidebar, texto secundário e foco) precisam ser
 * triplets HSL válidos para hsl(var(--x)) e atingir WCAG 2.2 1.4.3/1.4.11.
 *
 * jsdom não avalia media queries; o teste "força" a query extraindo as regras
 * de dentro do @media e aplicando-as como folha comum no documento.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss, { type AtRule } from 'postcss';
import { afterEach, describe, expect, it } from 'vitest';

const cssPath = join(process.cwd(), 'src/styles/high-contrast.css');
const root = postcss.parse(readFileSync(cssPath, 'utf8'));

function blocoAltoContraste(): AtRule | undefined {
  let bloco: AtRule | undefined;
  root.walkAtRules('media', (at) => {
    if (/prefers-contrast:\s*more/.test(at.params)) bloco = at;
  });
  return bloco;
}

const TRIPLET = /^(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/;

function hslParaRgb(valor: string): [number, number, number] {
  const m = TRIPLET.exec(valor.trim());
  if (!m) throw new Error(`não é triplet HSL: "${valor}"`);
  const h = Number(m[1]) / 360;
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

function luminancia(valor: string) {
  const [r, g, b] = hslParaRgb(valor).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

let estilo: HTMLStyleElement | null = null;
afterEach(() => {
  estilo?.remove();
  estilo = null;
  document.documentElement.className = '';
});

function forcarMediaQuery() {
  const bloco = blocoAltoContraste();
  if (!bloco) throw new Error('bloco prefers-contrast: more ausente');
  estilo = document.createElement('style');
  estilo.textContent = bloco.nodes?.map((n) => n.toString()).join('\n') ?? '';
  document.head.appendChild(estilo);
}

function token(nome: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
}

describe('high-contrast.css (N-052)', () => {
  it('usa a query da especificação (more), não o valor obsoleto high', () => {
    expect(blocoAltoContraste()).toBeDefined();
    let obsoleta = false;
    root.walkAtRules('media', (at) => {
      if (/prefers-contrast:\s*high/.test(at.params)) obsoleta = true;
    });
    expect(obsoleta).toBe(false);
  });

  it.each(['', 'dark', 'light'])(
    'com a query forçada, tema "%s" recebe os tokens do shell como triplets HSL',
    (tema) => {
      document.documentElement.className = tema;
      forcarMediaQuery();
      for (const nome of [
        '--background',
        '--foreground',
        '--border',
        '--sidebar-background',
        '--sidebar-border',
        '--muted-foreground',
        '--ring',
      ]) {
        expect(token(nome), nome).toMatch(TRIPLET);
      }
    }
  );

  it('os pares do shell atingem o contraste mínimo WCAG', () => {
    forcarMediaQuery();
    // 1.4.3 texto: 4.5:1
    expect(contraste(token('--foreground'), token('--background'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(token('--muted-foreground'), token('--background'))).toBeGreaterThanOrEqual(
      4.5
    );
    // 1.4.11 não-texto (bordas e anel de foco): 3:1
    expect(contraste(token('--border'), token('--background'))).toBeGreaterThanOrEqual(3);
    expect(
      contraste(token('--sidebar-border'), token('--sidebar-background'))
    ).toBeGreaterThanOrEqual(3);
    expect(contraste(token('--ring'), token('--background'))).toBeGreaterThanOrEqual(3);
  });
});
