/**
 * Regra ESLint: query-handles-error (E-118)
 *
 * `const { data: itens = [], isLoading } = useAlgo();` sem `isError`/`error`
 * faz a falha da consulta virar a mesma tela de "nenhum item" (ou KPI R$ 0,00):
 * o usuário conclui que não há dados quando na verdade não carregou.
 *
 * Reporta desestruturação de um hook `use*()` que pega `data` e um estado de
 * carregamento (`isLoading`/`isFetching`/`isPending`) mas nenhum de `isError`,
 * `error`, `status`, `isSuccess` (nem `...resto`). Guardar o resultado inteiro
 * numa variável (`const consulta = useAlgo()`) não é reportado: o objeto pode
 * ir para `<QueryBoundary queries={consulta}>`/`<QueryErrorState>`.
 */

const CARREGANDO = new Set(['isLoading', 'isFetching', 'isPending']);
const TRATA_ERRO = new Set(['isError', 'error', 'status', 'isSuccess']);

function desembrulha(no) {
  let atual = no;
  while (
    atual &&
    (atual.type === 'TSAsExpression' ||
      atual.type === 'TSNonNullExpression' ||
      atual.type === 'TSSatisfiesExpression')
  ) {
    atual = atual.expression;
  }
  return atual;
}

function nomeDaChave(prop) {
  if (prop.type !== 'Property' || prop.computed) return null;
  if (prop.key.type === 'Identifier') return prop.key.name;
  if (prop.key.type === 'Literal') return String(prop.key.value);
  return null;
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Consulta desestruturada com data + isLoading precisa tratar erro (isError/error)',
    },
    schema: [],
    messages: {
      semErro:
        "'{{hook}}()' desestruturado sem isError/error: em falha a tela mostra vazio/zero como se fosse real. Trate com <QueryBoundary>/<QueryErrorState> ou desestruture isError.",
    },
  },

  create(context) {
    return {
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern') return;
        const init = desembrulha(node.init);
        if (!init || init.type !== 'CallExpression') return;
        const callee = init.callee;
        if (callee.type !== 'Identifier' || !/^use[A-Z]/.test(callee.name)) return;

        const props = node.id.properties;
        if (props.some((p) => p.type === 'RestElement')) return;
        const chaves = props.map(nomeDaChave).filter(Boolean);
        if (!chaves.includes('data')) return;
        if (!chaves.some((c) => CARREGANDO.has(c))) return;
        if (chaves.some((c) => TRATA_ERRO.has(c))) return;

        context.report({ node: node.id, messageId: 'semErro', data: { hook: callee.name } });
      },
    };
  },
};
