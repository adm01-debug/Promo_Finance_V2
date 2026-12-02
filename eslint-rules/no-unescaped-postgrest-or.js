/**
 * Regra ESLint: no-unescaped-postgrest-or (E-053)
 *
 * `.or()` do PostgREST recebe uma gramática (`col.op.valor,and(...)`):
 * vírgula, ponto e parênteses separam termos. Interpolar texto do usuário cru
 * — `` .or(`nome.ilike.%${busca}%`) `` — faz `a,b)` quebrar a consulta ou
 * virar outro filtro.
 *
 * Toda interpolação dentro de um template passado a `.or()` precisa passar
 * por `valorPostgrest(...)` (valor entre aspas, escapado) ou
 * `padraoIlikeContem(...)` (padrão ILIKE "contém" com curingas literais),
 * ambos de src/lib/postgrest-filtros.ts.
 */

const ESCAPADORES = new Set(['valorPostgrest', 'padraoIlikeContem']);

function chamadaEscapadora(expr) {
  return (
    !!expr &&
    expr.type === 'CallExpression' &&
    expr.callee.type === 'Identifier' &&
    ESCAPADORES.has(expr.callee.name)
  );
}

/**
 * Aceita a chamada direta ou uma `const` cujo valor é a chamada
 * (`const termo = padraoIlikeContem(busca)` e depois `${termo}`).
 */
function escapado(expr, sourceCode) {
  if (chamadaEscapadora(expr)) return true;
  if (!expr || expr.type !== 'Identifier') return false;
  for (let escopo = sourceCode.getScope(expr); escopo; escopo = escopo.upper) {
    const variavel = escopo.set.get(expr.name);
    if (!variavel) continue;
    const def = variavel.defs[0];
    return (
      variavel.defs.length === 1 &&
      def.type === 'Variable' &&
      def.parent.kind === 'const' &&
      chamadaEscapadora(def.node.init)
    );
  }
  return false;
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Exige valorPostgrest/padraoIlikeContem em toda interpolação de template passado a `.or()`.',
    },
    schema: [],
    messages: {
      cru: 'Valor interpolado cru em `.or()`: `,` `.` `(` `)` do valor viram gramática do PostgREST. Use `valorPostgrest(...)` ou `padraoIlikeContem(...)` de src/lib/postgrest-filtros.ts (E-053).',
    },
  },

  create(context) {
    const sourceCode = context.sourceCode || context.getSourceCode();
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type !== 'MemberExpression' ||
          callee.computed ||
          callee.property.type !== 'Identifier' ||
          callee.property.name !== 'or'
        ) {
          return;
        }
        const arg = node.arguments[0];
        if (!arg || arg.type !== 'TemplateLiteral') return;
        for (const expr of arg.expressions) {
          if (!escapado(expr, sourceCode)) context.report({ node: expr, messageId: 'cru' });
        }
      },
    };
  },
};
