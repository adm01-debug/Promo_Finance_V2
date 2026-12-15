/**
 * Testes — regra ESLint `no-literal-query-key` (E-049).
 *
 * O arquivo da regra mora fora de `src/`, mas o teste mora aqui porque o
 * vitest só varre `src/**`.
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/no-literal-query-key.js';

const require = createRequire(import.meta.url);
const parserTs = require('@typescript-eslint/parser');
const tester = new RuleTester({
  languageOptions: { parser: parserTs, ecmaVersion: 2022, sourceType: 'module' },
});

describe('no-literal-query-key', () => {
  tester.run('chaves de query', regra as never, {
    valid: [
      'useQuery({ queryKey: queryKeys.centrosCusto.list(empresaId), queryFn });',
      'qc.invalidateQueries({ queryKey: queryKeys.centrosCusto.all() });',
      // Atalho de objeto referenciando uma chave da fábrica.
      'const queryKey = queryKeys.empresas.min(); useQuery({ queryKey, queryFn });',
      // Outras propriedades com array não são chave de query.
      "const cfg = { colunas: ['a', 'b'] };",
      // A própria fábrica pode (e deve) conter os literais.
      {
        code: "export const queryKeys = { x: { all: () => ({ queryKey: ['x'] }) } };",
        filename: '/repo/src/lib/query-keys.ts',
      },
    ],
    invalid: [
      {
        code: "useQuery({ queryKey: ['centros_custo'], queryFn });",
        errors: [{ messageId: 'literal' }],
      },
      {
        code: "qc.invalidateQueries({ queryKey: ['centros-custo', id] as const });",
        errors: [{ messageId: 'literal' }],
      },
      {
        code: "qc.prefetchQuery({ 'queryKey': [...BASE, empresaId], queryFn });",
        errors: [{ messageId: 'literal' }],
      },
    ],
  });
});
