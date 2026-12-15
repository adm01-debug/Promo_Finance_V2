/**
 * Regra ESLint: no-literal-query-key (E-049)
 *
 * `queryKey: ['centros_custo']` escrito à mão em cada hook deixou a mesma
 * entidade sob três raízes (`centros_custo`, `centros-custo`,
 * `centros-custo-min`): a invalidação de uma não alcançava as outras, e o
 * prefetch do boot gravava em chaves que nenhum consumidor lia.
 *
 * Nos arquivos já migrados, toda chave vem da fábrica `queryKeys`
 * (src/lib/query-keys.ts). A regra recusa `queryKey: [ ... ]` literal — em
 * `useQuery`, `prefetchQuery`, `invalidateQueries` ou qualquer objeto de
 * opções. A própria fábrica não é verificada (é onde os literais moram).
 *
 * A adoção é progressiva: eslint.config.js liga a regra como erro na lista de
 * arquivos migrados; ampliar a lista é como a migração avança.
 */

/** Remove empacotamentos que não mudam o valor (`as const`, `satisfies`, `!`). */
function desembrulha(no) {
  let atual = no;
  while (
    atual &&
    (atual.type === 'TSAsExpression' ||
      atual.type === 'TSSatisfiesExpression' ||
      atual.type === 'TSNonNullExpression')
  ) {
    atual = atual.expression;
  }
  return atual;
}

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Proíbe `queryKey: [...]` literal: use a fábrica `queryKeys` de src/lib/query-keys.ts.',
    },
    schema: [],
    messages: {
      literal:
        'queryKey literal: use a fábrica `queryKeys` (src/lib/query-keys.ts). Chave escrita à mão diverge entre hooks e a invalidação deixa de alcançar todos os consumidores (E-049).',
    },
  },

  create(context) {
    const arquivo = (context.filename || context.getFilename()).replace(/\\/g, '/');
    if (arquivo.endsWith('src/lib/query-keys.ts')) return {};

    return {
      Property(node) {
        if (node.computed) return;
        const nome =
          node.key.type === 'Identifier'
            ? node.key.name
            : node.key.type === 'Literal'
              ? node.key.value
              : null;
        if (nome !== 'queryKey') return;
        const valor = desembrulha(node.value);
        if (valor && valor.type === 'ArrayExpression') {
          context.report({ node: node.value, messageId: 'literal' });
        }
      },
    };
  },
};
