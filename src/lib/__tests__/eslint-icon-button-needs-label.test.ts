/**
 * Testes — regra ESLint `icon-button-needs-label` (E-093)
 *
 * O arquivo da regra mora em eslint-rules/, o teste mora aqui porque o vitest
 * só varre `src/**`.
 */
import { describe } from 'vitest';
import { RuleTester } from 'eslint';
import { createRequire } from 'node:module';

import regra from '../../../eslint-rules/icon-button-needs-label.js';

const require = createRequire(import.meta.url);
const parserTs = require('@typescript-eslint/parser');
const tester = new RuleTester({
  languageOptions: {
    parser: parserTs,
    ecmaVersion: 2022,
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const erro = [{ messageId: 'semNome' }];

describe('icon-button-needs-label', () => {
  tester.run('icon-button-needs-label', regra as never, {
    valid: [
      '<Button size="icon" aria-label="Excluir"><Trash2 /></Button>',
      '<Button size="icon-sm" title="Copiar"><Copy /></Button>',
      '<Button size="icon" aria-labelledby="rotulo"><X /></Button>',
      '<Button size="icon"><X /><span className="sr-only">Fechar</span></Button>',
      '<Button size="icon">OK</Button>',
      '<Button size="icon" asChild><a href="/x" aria-label="Abrir"><Link2 /></a></Button>',
      // Spread pode trazer o nome: a regra não julga.
      '<Button size="icon" {...props}><X /></Button>',
      // Tamanho que não é ícone.
      '<Button size="sm"><X /></Button>',
      '<Button><X /></Button>',
      // Rótulo vindo de expressão (texto dinâmico).
      '<Button size="icon">{rotulo}</Button>',
    ],
    invalid: [
      { code: '<Button size="icon"><Trash2 /></Button>', errors: erro },
      { code: '<Button size="icon-sm"><Copy className="h-4 w-4" /></Button>', errors: erro },
      { code: "<Button size={cond ? 'icon' : 'sm'}><X /></Button>", errors: erro },
      {
        code: '<Button size="icon">{loading ? <Loader2 /> : <Send />}</Button>',
        errors: erro,
      },
      { code: '<Button size="icon" asChild><a href="/x"><Link2 /></a></Button>', errors: erro },
      { code: '<Button size="icon" />', errors: erro },
    ],
  });
});
