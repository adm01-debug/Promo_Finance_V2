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
      // Variável com o resultado: `r.error` lido antes de `r.data`.
      "async function f() { const r = await supabase.from('t').select('*'); if (r.error) throw r.error; return r.data; }",
      "async function f() { const r = await supabase.from('t').select('*', { count: 'exact', head: true }); if (r.error) throw r.error; return r.count; }",
      // Repassada inteira: quem recebe decide.
      "async function f() { const r = await supabase.from('t').select('*'); return mustSucceed(r, 'x'); }",
      // Promise.all com `error` lido em cada posição.
      "async function f() { const [a, b] = await Promise.all([supabase.from('a').select(), supabase.from('b').select()]); if (a.error) throw a.error; if (b.error) throw b.error; return [a.data, b.data]; }",
      "async function f() { const [{ data: a, error: ea }, { data: b, error: eb }] = await Promise.all([supabase.from('a').select(), supabase.rpc('fn')]); }",
      // Promise.all de algo que não é consulta do Supabase.
      "async function f() { const [a] = await Promise.all([fetch('x')]); return a.data; }",
      "async function f() { const [a] = await Promise.all([supabase.functions.invoke('fn')]); return a.data; }",
      // `.then` lendo `error`.
      "supabase.from('t').select().then(({ data, error }) => { if (error) return; use(data); });",
      "supabase.from('t').select().then((r) => { if (r.error) return; use(r.data); });",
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
      // Variável com o resultado, `.data`/`.count` lidos sem `.error`.
      {
        code: "async function f() { const r = await supabase.from('t').select('*'); return r.data; }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const r = await supabaseDyn.from('t').select('*', { count: 'exact', head: true }); return r.count || 0; }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const r = await supabase.from('t').select('*').single(); return r!.data?.id; }",
        errors: [{ messageId: 'semErro' }],
      },
      // Promise.all: cada posição sem `error` é reportada.
      {
        code: "async function f() { const [a, b] = await Promise.all([supabase.from('a').select(), supabase.from('b').select()]); if (a.error) throw a.error; return [a.data, b.data]; }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f() { const [{ data: a }, { data: b, error }] = await Promise.all([supabase.from('a').select(), supabase.rpc('fn')]); }",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "async function f(ok) { const [a] = await Promise.all([ok ? supabase.from('t').select() : Promise.resolve({ data: [], error: null })]); return a.data ?? []; }",
        errors: [{ messageId: 'semErro' }],
      },
      // `.then` sem `error`.
      {
        code: "supabase.from('t').select().eq('id', 1).maybeSingle().then(({ data }) => use(data));",
        errors: [{ messageId: 'semErro' }],
      },
      {
        code: "supabase.rpc('fn').then((r) => use(r.data));",
        errors: [{ messageId: 'semErro' }],
      },
    ],
  });
});
