/**
 * E-139 - tokens Vela com <alpha-value>: bg-acc/20, border-bad/40 etc. só geram
 * CSS no Tailwind 3 se a cor do tema aceitar opacidade. Compila as classes com
 * o tailwind.config.ts real e confere o CSS gerado.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, expect, it } from 'vitest';

import config from '../../../tailwind.config';

async function compilar(classes: string[]) {
  // O Tailwind 3 traz o seu próprio `postcss` (versão aninhada); o plugins
  // tipado por esse postcss não é o mesmo que o de topo. O valor em runtime é
  // o plugin certo — o cast só atravessa os dois tipos de `Plugin`.
  const plugin = tailwindcss({
    ...config,
    content: [{ raw: classes.join(' '), extension: 'html' }],
  }) as unknown as postcss.AcceptedPlugin;
  const resultado = await postcss([plugin]).process('@tailwind utilities;', { from: undefined });
  return resultado.css;
}

describe('tokens Vela no Tailwind (E-139)', () => {
  it('modificador de opacidade gera regra com o canal RGB do token', async () => {
    const css = await compilar([
      'border-acc/20',
      'bg-bad/90',
      'bg-bg-3/50',
      'ring-ok/20',
      'bg-info/10',
    ]);
    expect(css).toMatch(/\.border-acc\\\/20\s*\{[^}]*rgb\(var\(--acc-rgb\) \/ 0\.2\)/);
    expect(css).toMatch(/\.bg-bad\\\/90\s*\{[^}]*rgb\(var\(--bad-rgb\) \/ 0\.9\)/);
    expect(css).toContain('.bg-bg-3\\/50');
    expect(css).toContain('.ring-ok\\/20');
    expect(css).toContain('.bg-info\\/10');
  });

  it('E-140: font-display e shadow-glow-* têm definição no tema', async () => {
    const css = await compilar(['font-display', 'shadow-glow-primary', 'shadow-glow-coins']);
    expect(css).toMatch(/\.font-display\s*\{[^}]*font-family:\s*var\(--font-heading\)/);
    expect(css).toMatch(/\.shadow-glow-primary\s*\{[^}]*var\(--shadow-glow-primary\)/);
    expect(css).toMatch(/\.shadow-glow-coins\s*\{[^}]*var\(--shadow-glow-coins\)/);
    const indexCss = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
    expect(indexCss).toMatch(/--shadow-glow-primary:\s*[^;]+;/);
    expect(indexCss).toMatch(/--shadow-glow-coins:\s*[^;]+;/);
  });

  it('E-101: tokens de botão e text-info-foreground geram CSS', async () => {
    const css = await compilar([
      'bg-acc-strong',
      'text-on-acc',
      'text-on-status',
      'text-info-foreground',
      'bg-info',
    ]);
    expect(css).toContain('.bg-acc-strong');
    expect(css).toContain('.text-on-acc');
    expect(css).toContain('.text-on-status');
    expect(css).toMatch(/\.text-info-foreground\s*\{[^}]*hsl\(var\(--info-foreground\)\)/);
    expect(css).toMatch(/\.bg-info\s*\{[^}]*var\(--info-rgb\)/);
  });

  it('E-141: border-line/divide-line/ring-line-2 (substitutos de white/NN) geram CSS', async () => {
    const css = await compilar(['border-line', 'border-line-2', 'divide-line', 'ring-line-2']);
    expect(css).toMatch(/\.border-line\s*\{[^}]*border-color:\s*var\(--line\)/);
    expect(css).toMatch(/\.border-line-2\s*\{[^}]*border-color:\s*var\(--line-2\)/);
    expect(css).toMatch(/\.divide-line[^{]*\{[^}]*var\(--line\)/);
    expect(css).toMatch(/\.ring-line-2\s*\{[^}]*var\(--line-2\)/);
  });

  it('classe sem modificador continua opaca', async () => {
    const css = await compilar(['bg-acc', 'text-t0']);
    expect(css).toMatch(/\.bg-acc\s*\{[^}]*rgb\(var\(--acc-rgb\) \/ var\(--tw-bg-opacity/);
    expect(css).toContain('.text-t0');
  });
});
