/**
 * Testes — regra ESLint `no-locale-sem-idioma` (E-027)
 *
 * Mora em src/ porque o vitest só varre src/** (padrão das regras locais).
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/no-locale-sem-idioma.js';

// Mesmos textos de sugestão da regra: o RuleTester exige todo placeholder.
const SUGESTAO = {
  toLocaleDateString: "formatDate(x) de '@/lib/formatters'",
  toLocaleTimeString: "formatDateTime(x) de '@/lib/formatters'",
  toLocaleString: "formatNumber(x) ou formatDateTime(x) de '@/lib/formatters'",
};

const require = createRequire(import.meta.url);
const tester = new RuleTester({
  languageOptions: {
    parser: require('@typescript-eslint/parser'),
    ecmaVersion: 2022,
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

describe('no-locale-sem-idioma', () => {
  tester.run('no-locale-sem-idioma', regra as never, {
    valid: [
      // Locale explícito: o formato não depende do navegador.
      "const a = d.toLocaleDateString('pt-BR');",
      "const a = n.toLocaleString('pt-BR', { minimumFractionDigits: 2 });",
      "const a = d.toLocaleTimeString('pt-BR');",
      // Helpers da casa.
      'const a = formatDate(x);',
      // Outro método sem argumento não é alvo.
      'const a = d.toISOString();',
      'const a = s.trim();',
      // Acesso sem chamada.
      'const f = d.toLocaleDateString;',
    ],
    invalid: [
      {
        code: 'const a = d.toLocaleDateString();',
        errors: [
          {
            messageId: 'semIdioma',
            data: { metodo: 'toLocaleDateString', sugestao: SUGESTAO.toLocaleDateString },
          },
        ],
      },
      {
        code: 'const a = n.toLocaleString();',
        errors: [
          {
            messageId: 'semIdioma',
            data: { metodo: 'toLocaleString', sugestao: SUGESTAO.toLocaleString },
          },
        ],
      },
      {
        code: 'const a = d.toLocaleTimeString();',
        errors: [
          {
            messageId: 'semIdioma',
            data: { metodo: 'toLocaleTimeString', sugestao: SUGESTAO.toLocaleTimeString },
          },
        ],
      },
      {
        code: 'const a = <span>{new Date(x.created_at).toLocaleDateString()}</span>;',
        errors: [
          {
            messageId: 'semIdioma',
            data: { metodo: 'toLocaleDateString', sugestao: SUGESTAO.toLocaleDateString },
          },
        ],
      },
    ],
  });
});
