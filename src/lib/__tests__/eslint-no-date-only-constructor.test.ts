/**
 * Testes — regra ESLint `no-date-only-constructor` (E-022)
 *
 * `new Date('YYYY-MM-DD')` é meia-noite UTC (21h do dia anterior em BRT).
 * A regra barra o construtor sobre colunas de data e aponta `parseDateOnly`.
 * O arquivo da regra mora fora de `src/`; o teste mora aqui porque o vitest
 * só varre `src/**`.
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/no-date-only-constructor.js';

const require = createRequire(import.meta.url);
const parserTs = require('@typescript-eslint/parser');
const tester = new RuleTester({
  languageOptions: { parser: parserTs, ecmaVersion: 2022, sourceType: 'module' },
});

describe('no-date-only-constructor', () => {
  tester.run('colunas de data', regra as never, {
    valid: [
      'const d = parseDateOnly(c.data_vencimento);',
      'const agora = new Date();',
      'const d = new Date(2026, 11, 1);',
      'const d = new Date(Date.now() - 1000);',
      'const d = new Date(c.created_at);',
      'const d = new Date(`${c.data_vencimento}T00:00:00`);',
      'const d = new Date(dataVencimento);',
      'const copia = new Date(inicio);',
    ],
    invalid: [
      {
        code: 'const d = new Date(c.data_vencimento);',
        errors: [{ messageId: 'dataSomenteDia' }],
      },
      {
        code: 'const d = new Date(nota.data_emissao);',
        errors: [{ messageId: 'dataSomenteDia' }],
      },
      {
        code: 'const d = new Date(p.data_pagamento!);',
        errors: [{ messageId: 'dataSomenteDia' }],
      },
      {
        code: 'const d = new Date(conta?.primeiro_vencimento as string);',
        errors: [{ messageId: 'dataSomenteDia' }],
      },
      {
        code: "const d = new Date(row['data_competencia']);",
        errors: [{ messageId: 'dataSomenteDia' }],
      },
      {
        code: 'const d = new Date(data_inicio);',
        errors: [{ messageId: 'dataSomenteDia' }],
      },
    ],
  });
});
