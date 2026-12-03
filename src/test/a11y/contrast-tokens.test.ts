/**
 * E-101 - botões de cor sólida e pares *-foreground atingem 4,5:1 (WCAG 1.4.3)
 * nos temas escuro e claro. A lógica fica em scripts/a11y/contrast.mjs (também
 * executável via node) e este teste a roda contra o src/index.css real.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { buttonVariants } from '@/components/ui/button.variants';

import {
  MINIMO_TEXTO,
  avaliar,
  canalParaRgb,
  hslParaRgb,
  razao,
} from '../../../scripts/a11y/contrast.mjs';

const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');

describe('scripts/a11y/contrast.mjs (E-101)', () => {
  it('calcula a razão WCAG de referência', () => {
    expect(razao([0, 0, 0], [1, 1, 1])).toBeCloseTo(21, 5);
    expect(razao(canalParaRgb('255 255 255'), hslParaRgb('0 0% 100%'))).toBeCloseTo(1, 5);
    // #767676 sobre branco é o limite clássico de 4,5:1
    expect(razao(canalParaRgb('118 118 118'), [1, 1, 1])).toBeGreaterThanOrEqual(4.5);
  });

  it('reprova o par antigo text-t0 sobre bg-ok do tema escuro (1,7:1)', () => {
    const [r] = avaliar(css, [['t0-rgb', 'ok-rgb', 'antes do E-101']]).filter(
      (x) => x.tema === 'escuro'
    );
    expect(r.ok).toBe(false);
    expect(r.razao).toBeLessThan(2);
  });

  it.each(avaliar(css).map((r) => [r.tema, r.onde, r] as const))(
    '%s: %s >= 4,5:1',
    (_tema, _onde, r) => {
      expect(r.razao, `--${r.texto} / --${r.fundo}`).toBeGreaterThanOrEqual(MINIMO_TEXTO);
    }
  );

  it('variantes de status do Button usam os tokens conferidos', () => {
    expect(buttonVariants({ variant: 'default' })).toMatch(/\bbg-acc-strong\b.*\btext-on-acc\b/);
    for (const [variant, fundo] of [
      ['destructive', 'bg-bad'],
      ['success', 'bg-ok'],
      ['warning', 'bg-warn'],
    ] as const) {
      const classes = buttonVariants({ variant });
      expect(classes).toContain(fundo);
      expect(classes).toContain('text-on-status');
      expect(classes).not.toMatch(/\btext-t0\b/);
    }
  });
});
