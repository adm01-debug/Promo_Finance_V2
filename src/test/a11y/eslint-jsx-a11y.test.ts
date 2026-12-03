/**
 * Contrato do gate de acessibilidade do ESLint (N-096): as regras do
 * eslint-plugin-jsx-a11y rodam de fato sobre o código e as que já foram
 * zeradas reprovam o lint (`error`), inclusive nos componentes do shadcn/ui.
 */
import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';
import path from 'node:path';

const eslint = new ESLint({ cwd: path.resolve(__dirname, '../../..') });

async function lint(code: string) {
  const [result] = await eslint.lintText(code, { filePath: 'src/components/__a11y_probe__.tsx' });
  return result.messages.map((m) => ({ rule: m.ruleId, severity: m.severity }));
}

const wrap = (jsx: string) =>
  `import { Input } from '@/components/ui/input';\nexport function Probe() {\n  return (\n    <>${jsx}</>\n  );\n}\n`;

describe('eslint jsx-a11y (N-096)', () => {
  it.each([
    ['jsx-a11y/aria-props', '<div aria-labeledby="x" />'],
    ['jsx-a11y/anchor-has-content', '<a href="/x" />'],
    ['jsx-a11y/role-has-required-aria-props', '<span role="combobox" tabIndex={0} />'],
    ['jsx-a11y/no-autofocus', '<input aria-label="x" autoFocus />'],
    ['jsx-a11y/no-autofocus', '<Input aria-label="x" autoFocus />'],
    // E-095: Card/div clicável sem teclado
    ['jsx-a11y/click-events-have-key-events', '<Card onClick={() => {}}>KPI</Card>'],
    ['jsx-a11y/no-static-element-interactions', '<div onClick={() => {}}>linha</div>'],
  ])('%s reprova o lint', async (rule, jsx) => {
    const msgs = await lint(wrap(jsx));
    expect(msgs).toContainEqual({ rule, severity: 2 });
  });

  it('role="list" em <ul> é permitido (Safari/VoiceOver com list-style zerado)', async () => {
    const msgs = await lint(wrap('<ul role="list"><li>a</li></ul>'));
    expect(msgs.filter((m) => m.rule?.startsWith('jsx-a11y/'))).toEqual([]);
  });
});
