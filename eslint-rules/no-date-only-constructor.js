/**
 * Regra ESLint: no-date-only-constructor
 *
 * Colunas `date` do Postgres chegam do Supabase como `'YYYY-MM-DD'`, e
 * `new Date('2026-12-01')` é meia-noite **UTC** — em BRT, 21h de 30/11. Daí
 * vinham o dia inicial sumindo dos filtros de período, KPIs de "vence hoje"
 * errados e datas exibidas um dia antes (E-020).
 *
 * A regra proíbe `new Date(x)` quando `x` é um identificador ou propriedade
 * com cara de coluna de data — nome começando com `data_` ou terminando em
 * `_vencimento`/`_emissao` — e manda usar `parseDateOnly` (src/lib/formatters),
 * que lê `YYYY-MM-DD` como meia-noite local e mantém o parse nativo para
 * timestamps com fuso. Sem allowlist: ocorrência nova reprova o lint.
 */

const NOME_DE_DATA = /^data_|_vencimento$|_emissao$/;

/** Remove empacotamentos que não mudam o valor (`as`, `!`, `satisfies`). */
function desembrulha(no) {
  let atual = no;
  while (
    atual &&
    (atual.type === 'TSAsExpression' ||
      atual.type === 'TSNonNullExpression' ||
      atual.type === 'TSSatisfiesExpression' ||
      atual.type === 'ChainExpression')
  ) {
    atual = atual.expression;
  }
  return atual;
}

/** Nome final da expressão (`c.data_vencimento` → `data_vencimento`). */
function nomeFinal(no) {
  const alvo = desembrulha(no);
  if (!alvo) return null;
  if (alvo.type === 'Identifier') return alvo.name;
  if (alvo.type === 'MemberExpression') {
    if (!alvo.computed && alvo.property.type === 'Identifier') return alvo.property.name;
    if (alvo.computed && alvo.property.type === 'Literal' && typeof alvo.property.value === 'string') {
      return alvo.property.value;
    }
  }
  return null;
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Proíbe new Date(<coluna de data>) — YYYY-MM-DD vira meia-noite UTC (dia anterior em BRT). Use parseDateOnly.',
    },
    schema: [],
    messages: {
      dataSomenteDia:
        "new Date({{nome}}) lê 'YYYY-MM-DD' como meia-noite UTC (21h do dia anterior em BRT). Use parseDateOnly({{nome}}) de '@/lib/formatters'.",
    },
  },

  create(context) {
    return {
      NewExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'Date') return;
        if (node.arguments.length !== 1) return;
        const nome = nomeFinal(node.arguments[0]);
        if (!nome || !NOME_DE_DATA.test(nome)) return;
        context.report({
          node,
          messageId: 'dataSomenteDia',
          data: { nome: context.sourceCode.getText(node.arguments[0]) },
        });
      },
    };
  },
};
