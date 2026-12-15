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
const indexCss = postcss.parse(readFileSync(join(process.cwd(), 'src/index.css'), 'utf8'));

/** Regras de tema de topo de index.css (:root/.dark/.light) - só os tokens, sem
 *  @tailwind/@layer que o jsdom não entende. Simula a cascata real: tema primeiro,
 *  high-contrast.css por cima. */
function regrasDeTema() {
  const regras: string[] = [];
  indexCss.each((n) => {
    if (n.type === 'rule' && /^(:root|\.dark|\.light)/.test(n.selector)) regras.push(n.toString());
  });
  return regras.join('\n');
}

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

let estilos: HTMLStyleElement[] = [];
afterEach(() => {
  estilos.forEach((e) => e.remove());
  estilos = [];
  document.documentElement.className = '';
});

function injetar(css: string) {
  const el = document.createElement('style');
  el.textContent = css;
  document.head.appendChild(el);
  estilos.push(el);
}

function forcarMediaQuery() {
  const bloco = blocoAltoContraste();
  if (!bloco) throw new Error('bloco prefers-contrast: more ausente');
  injetar(regrasDeTema());
  injetar(bloco.nodes?.map((n) => n.toString()).join('\n') ?? '');
}

function token(nome: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
}

describe('high-contrast.css (N-052, N-088, E-100)', () => {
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
        '--card',
        '--primary',
      ]) {
        expect(token(nome), nome).toMatch(TRIPLET);
      }
    }
  );

  it.each(['', 'dark', 'light'])(
    'tema "%s": pares do shell e das superfícies atingem o contraste mínimo WCAG',
    (tema) => {
      document.documentElement.className = tema;
      forcarMediaQuery();
      const texto: Array<[string, string]> = [
        ['--foreground', '--background'],
        ['--muted-foreground', '--background'],
        ['--card-foreground', '--card'],
        ['--muted-foreground', '--card'],
        ['--muted-foreground', '--muted'],
        ['--popover-foreground', '--popover'],
        ['--sidebar-foreground', '--sidebar-background'],
      ];
      // 1.4.3 texto: 4.5:1
      for (const [fg, bg] of texto) {
        expect(contraste(token(fg), token(bg)), `${fg} x ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      // 1.4.11 não-texto (bordas e anel de foco): 3:1
      const naoTexto: Array<[string, string]> = [
        ['--border', '--background'],
        ['--border', '--card'],
        ['--sidebar-border', '--sidebar-background'],
        ['--ring', '--background'],
        ['--ring', '--card'],
        ['--primary', '--background'],
      ];
      for (const [fg, bg] of naoTexto) {
        expect(contraste(token(fg), token(bg)), `${fg} x ${bg}`).toBeGreaterThanOrEqual(3);
      }
      expect(
        contraste(token('--primary-foreground'), token('--primary')),
        '--primary-foreground x --primary'
      ).toBeGreaterThanOrEqual(4.5);
    }
  );

  // E-100: telas Vela (bg-bg-*, text-t*, border-line, acc) não passam pelos
  // tokens shadcn; o canal --x-rgb também precisa ser sobrescrito.
  it.each(['', 'dark', 'light'])(
    'tema "%s": tokens Vela também ficam em alto contraste',
    (tema) => {
      document.documentElement.className = tema;
      forcarMediaQuery();
      const rgb = (nome: string) => {
        const m = /^(\d+) (\d+) (\d+)$/.exec(token(nome));
        if (!m) throw new Error(`${nome} não é canal RGB: "${token(nome)}"`);
        return m.slice(1).map(Number) as [number, number, number];
      };
      const rgbParaHsl = ([r, g, b]: [number, number, number]) => {
        const [rr, gg, bb] = [r / 255, g / 255, b / 255];
        const max = Math.max(rr, gg, bb);
        const min = Math.min(rr, gg, bb);
        const l = (max + min) / 2;
        if (max === min) return `0 0% ${(l * 100).toFixed(4)}%`;
        const d = max - min;
        const sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        let h = 0;
        if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
        else if (max === gg) h = (bb - rr) / d + 2;
        else h = (rr - gg) / d + 4;
        return `${(h * 60).toFixed(4)} ${(sat * 100).toFixed(4)}% ${(l * 100).toFixed(4)}%`;
      };
      const c = (a: string, b: string) => contraste(rgbParaHsl(rgb(a)), rgbParaHsl(rgb(b)));
      for (const fundo of [
        '--bg-0-rgb',
        '--bg-1-rgb',
        '--bg-2-rgb',
        '--bg-3-rgb',
        '--bg-inset-rgb',
      ]) {
        for (const texto of ['--t0-rgb', '--t1-rgb', '--t2-rgb']) {
          expect(c(texto, fundo), `${texto} x ${fundo}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(c('--acc-rgb', fundo), `--acc-rgb x ${fundo}`).toBeGreaterThanOrEqual(4.5);
      }
      // Bordas Vela opacas (sem alfa) - eram rgba 0.07/0.13, invisíveis.
      expect(token('--line')).toMatch(/^rgb\((0 0 0|255 255 255)\)$/);
      expect(token('--line-2')).toMatch(/^rgb\((0 0 0|255 255 255)\)$/);
    }
  );
});
