import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderMarkdown } from '../safe-markdown';

/** Renderiza num container real e devolve os elementos/atributos perigosos. */
function perigos(md: string) {
  const div = document.createElement('div');
  div.innerHTML = renderMarkdown(md);
  const comHandler = Array.from(div.querySelectorAll('*')).filter((el) =>
    Array.from(el.attributes).some((a) => a.name.startsWith('on') || /javascript:/i.test(a.value))
  );
  return {
    scripts: div.querySelectorAll('script, iframe, img, svg, a, object, embed').length,
    handlers: comHandler.length,
    texto: div.textContent ?? '',
  };
}

describe('renderMarkdown (E-007)', () => {
  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '**<svg onload=alert(1)>**',
    '- <iframe src="javascript:alert(1)"></iframe>',
    '`<a href="javascript:alert(1)">x</a>`',
    '```\n<object data="x"></object>\n```',
    '*"><img src=x onerror=alert(1)>*',
  ])('payload XSS vira texto: %s', (payload) => {
    const r = perigos(payload);
    expect(r.scripts).toBe(0);
    expect(r.handlers).toBe(0);
  });

  it('mantém a formatação suportada', () => {
    const html = renderMarkdown('**negrito** e *itálico* e `code`\n- item');
    expect(html).toContain('<strong>negrito</strong>');
    expect(html).toContain('<em>itálico</em>');
    expect(html).toContain('<code class="bg-muted px-1 rounded text-xs">code</code>');
    expect(html).toContain('<li>item</li>');
  });

  it('os 2 Copilots usam o helper e não têm cópia própria', () => {
    for (const arq of [
      '../../components/copilot/CopilotGlobalFloat.tsx',
      '../../components/tributario/dashboard/CopilotTributarioFloat.tsx',
    ]) {
      const fonte = readFileSync(resolve(__dirname, arq), 'utf8');
      expect(fonte).toContain("from '@/lib/safe-markdown'");
      expect(fonte).not.toMatch(/function (escapeHtml|renderMarkdown)/);
    }
  });
});
