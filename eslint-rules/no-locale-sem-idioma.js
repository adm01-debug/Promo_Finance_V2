/**
 * Regra ESLint: no-locale-sem-idioma
 *
 * `toLocaleDateString()`, `toLocaleString()` e `toLocaleTimeString()` sem
 * argumento usam o idioma do NAVEGADOR. Num Chrome em en-US a mesma tela que
 * mostra 02/12/2026 para um usuário mostra 12/2/2026 para o outro, e
 * 1.234.567 vira 1,234,567 — num sistema financeiro, data e valor ambíguos
 * são erro de leitura, não de estilo (E-027).
 *
 * A regra exige o locale explícito e aponta os helpers de `src/lib/formatters`
 * (`formatDate`, `formatDateTime`, `formatNumber`, `formatCurrency`), que já
 * fixam pt-BR — e, no caso das datas, leem `YYYY-MM-DD` como meia-noite local
 * em vez de UTC. Sem allowlist: ocorrência nova reprova o lint.
 */

const SUGESTAO = {
  toLocaleDateString: "formatDate(x) de '@/lib/formatters'",
  toLocaleTimeString: "formatDateTime(x) de '@/lib/formatters'",
  toLocaleString: "formatNumber(x) ou formatDateTime(x) de '@/lib/formatters'",
};

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Proíbe toLocaleDateString/toLocaleString/toLocaleTimeString sem locale — o formato passa a depender do idioma do navegador.',
    },
    schema: [],
    messages: {
      semIdioma:
        '{{metodo}}() sem locale segue o idioma do navegador (02/12/2026 vira 12/2/2026 em en-US). Use {{sugestao}} ou passe o locale: {{metodo}}("pt-BR", …).',
    },
  },

  create(contexto) {
    return {
      CallExpression(no) {
        if (no.arguments.length > 0) return;
        const callee = no.callee;
        if (callee.type !== 'MemberExpression' || callee.computed) return;
        if (callee.property.type !== 'Identifier') return;
        const metodo = callee.property.name;
        if (!Object.prototype.hasOwnProperty.call(SUGESTAO, metodo)) return;
        contexto.report({
          node: no,
          messageId: 'semIdioma',
          data: { metodo, sugestao: SUGESTAO[metodo] },
        });
      },
    };
  },
};
