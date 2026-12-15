/**
 * Testes — regra ESLint `no-unescaped-postgrest-or` (E-053).
 * O arquivo da regra mora fora de `src/`; o teste mora aqui porque o vitest
 * só varre `src/**`.
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/no-unescaped-postgrest-or.js';

const require = createRequire(import.meta.url);
const parserTs = require('@typescript-eslint/parser');
const tester = new RuleTester({
  languageOptions: { parser: parserTs, ecmaVersion: 2022, sourceType: 'module' },
});

describe('no-unescaped-postgrest-or', () => {
  tester.run('templates em .or()', regra as never, {
    valid: [
      'q.or(`nome.ilike.${padraoIlikeContem(busca)},doc.ilike.${padraoIlikeContem(busca)}`);',
      'q.or(`empresa_id.eq.${valorPostgrest(empresaId)},empresa_id.is.null`);',
      // `const` cujo valor já é o escapador.
      'const termo = padraoIlikeContem(busca); q.or(`a.ilike.${termo},b.ilike.${termo}`);',
      // Sem interpolação: nada a escapar.
      "q.or('status.eq.vencido,status.eq.pendente');",
      'q.or(`status.eq.vencido,status.eq.pendente`);',
      // Outros métodos não são a gramática do `.or()`.
      'q.ilike(`col`, `%${busca}%`);',
    ],
    invalid: [
      {
        code: 'q.or(`nome.ilike.%${busca}%`);',
        errors: [{ messageId: 'cru' }],
      },
      {
        code: 'let termo = padraoIlikeContem(busca); q.or(`a.ilike.${termo}`);',
        errors: [{ messageId: 'cru' }],
      },
      {
        code: 'const termo = `%${busca}%`; q.or(`a.ilike.${termo}`);',
        errors: [{ messageId: 'cru' }],
      },
      {
        code: 'q.or(`a.eq.${valorPostgrest(x)},b.eq.${y}`);',
        errors: [{ messageId: 'cru' }],
      },
      {
        code: 'supabase.from("t").select("*").or(`data.lt.${hoje.toISOString()}`);',
        errors: [{ messageId: 'cru' }],
      },
    ],
  });
});
