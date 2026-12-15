/* eslint-disable local/no-raw-white-alpha -- os casos inválidos da própria regra são strings de teste */
/**
 * Testes — regra ESLint `no-raw-white-alpha` (E-141)
 *
 * Mora em src/ porque o vitest só varre src/** (padrão das regras locais).
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/no-raw-white-alpha.js';

const require = createRequire(import.meta.url);
const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    ecmaVersion: 2022,
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

describe('no-raw-white-alpha', () => {
  tester.run('no-raw-white-alpha', regra as never, {
    valid: [
      'const a = <div className="border border-line divide-y divide-line ring-1 ring-line-2" />;',
      // Condicional ao tema escuro: permitido.
      'const a = <div className="border-border/70 dark:border-white/10" />;',
      "const a = cn('dark:hover:border-white/20');",
      // Gradiente decorativo e branco opaco ficam fora.
      'const a = <div className="bg-gradient-to-r from-white/0 via-white/40 to-white/0 text-white" />;',
      // Não é classe utilitária.
      "const url = 'https://exemplo.com/border-white';",
    ],
    invalid: [
      {
        code: 'const a = <div className="rounded border border-white/5 bg-background/5" />;',
        errors: [{ messageId: 'branco', data: { classe: 'border-white/5' } }],
      },
      {
        code: "const a = cn('divide-y divide-white/5', 'hover:border-white/10');",
        errors: [
          { messageId: 'branco', data: { classe: 'divide-white/5' } },
          { messageId: 'branco', data: { classe: 'hover:border-white/10' } },
        ],
      },
      {
        code: 'const a = `ring-1 ring-white/10 ${x}`;',
        errors: [{ messageId: 'branco', data: { classe: 'ring-white/10' } }],
      },
      {
        code: 'const a = <p className="text-white/70 bg-white/5" />;',
        errors: [
          { messageId: 'branco', data: { classe: 'text-white/70' } },
          { messageId: 'branco', data: { classe: 'bg-white/5' } },
        ],
      },
    ],
  });
});
