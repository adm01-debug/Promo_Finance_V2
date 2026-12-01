/**
 * Testes — regra ESLint `no-unchecked-supabase-result` (E-055).
 * O arquivo da regra mora fora de `src/`; o teste mora aqui porque o vitest
 * só varre `src/**`.
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/no-unchecked-supabase-result.js';

const require = createRequire(import.meta.url);
const parserTs = require('@typescript-eslint/parser');
const tester = new RuleTester({
  languageOptions: { parser: parserTs, ecmaVersion: 2022, sourceType: 'module' },
});

describe('no-unchecked-supabase-result', () => {
  tester.run('leituras do Supabase', regra as never, {
    valid: [
      "async function f() { const { data, error } = await supabase.from('t').select('*'); }",
      "async function f() { const { data: x, error: e } = await supabaseDyn.from('t').select('*'); }",
      "async function f() { const { count, error } = await supabase.from('t').select('*', { count: 'exact', head: true }); }",
      "async function f() { const { data, ...resto } = await supabase.rpc('fn'); }",
      // Auth/Storage/Functions têm contratos próprios: fora do escopo.
      'async function f() { const { data: { session } } = await supabase.auth.getSession(); }',
      "async function f() { const { data } = await supabase.storage.from('b').download('x'); }",
      "async function f() { const { data } = await supabase.functions.invoke('fn'); }",
      // Outro cliente qualquer.
      "async function f() { const { data } = await api.from('t').select('*'); }",
      // Resultado inteiro (o chamador decide).
      "async function f() { const r = await supabase.from('t').select('*'); }",
    ],
    invalid: [
      {
        code: "async function f() { const { data } = await supabase.from('t').select('*'); }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const { data: x } = await supabase.from('t').select('*').eq('id', 1).single(); }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const { count } = await supabase.from('t').select('*', { count: 'exact', head: true }); }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const { data } = await supabase.rpc('fn', {}); }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const { data } = await (supabase as unknown as X).from('t').select('*'); }",
        errors: [{ messageId: 'semErro' }],
      },
    ],
  });
});
