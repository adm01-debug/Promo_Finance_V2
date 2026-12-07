/**
 * Tipos das regras ESLint do repositório.
 *
 * As regras moram fora de `src/` e são JavaScript puro (carregadas pelo
 * `eslint.config.js` sem build). Os testes em `src/lib/__tests__/eslint-*`
 * importam os `.js`; sem esta declaração o `import` cai em `any` implícito
 * sob `strict` (TS7016) e o teste deixa de provar a forma da regra.
 */
import type { Rule } from 'eslint';

declare const regra: Rule.RuleModule;
export default regra;
