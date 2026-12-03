/**
 * E-011 — a regra que proíbe `import.meta.env.VITE_*` fora de src/config/env.ts
 * precisa disparar de verdade (o seletor antigo era inerte) e sem exceções além
 * do próprio env.ts.
 */
import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';
import { resolve } from 'node:path';

const raiz = resolve(__dirname, '../../..');
const codigo = 'export const x = import.meta.env.VITE_QUALQUER;\n';

async function erros(filePath: string) {
  const eslint = new ESLint({ cwd: raiz });
  const [res] = await eslint.lintText(codigo, { filePath: resolve(raiz, filePath) });
  return res.messages.filter((m) => m.ruleId === 'no-restricted-syntax');
}

describe('ESLint: import.meta.env.VITE_* só em env.ts (E-011)', () => {
  it('reprova leitura direta em hook', async () => {
    expect(await erros('src/hooks/qualquer.ts')).toHaveLength(1);
  }, 60_000);

  it('useWebPushSubscription.ts não tem mais exceção', async () => {
    expect(await erros('src/hooks/useWebPushSubscription.ts')).toHaveLength(1);
  }, 60_000);

  it('env.ts continua liberado', async () => {
    expect(await erros('src/config/env.ts')).toHaveLength(0);
  }, 60_000);
});
