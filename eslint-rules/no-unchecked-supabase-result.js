/**
 * Regra ESLint: no-unchecked-supabase-result (E-055)
 *
 * Irmã de `no-floating-supabase-write`, para leituras. O cliente do Supabase
 * não lança: `const { data } = await supabase.from(x).select()` sem pegar
 * `error` transforma RLS negada, timeout ou coluna inexistente em `data:
 * null` — e a tela mostra "nenhum registro", saldo zero ou segue o fluxo
 * como se a leitura tivesse dado certo.
 *
 * Reportado: desestruturação de objeto do resultado aguardado de uma cadeia
 * PostgREST (`<cliente>.from(...)…` ou `<cliente>.rpc(...)…`) que não pega
 * `error` (nem usa `...resto`). Auth, Storage e Functions ficam de fora — têm
 * contratos próprios.
 *
 * Corrija desestruturando `{ data, error }` e tratando o erro, ou usando
 * `mustSucceed(...)` / `bestEffort(...)` de src/lib/supabase-write.ts.
 */

const NAMESPACES_FORA = new Set(['auth', 'storage', 'functions', 'realtime', 'channel']);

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

/** Percorre a cadeia até a raiz; diz se passa por `.from()`/`.rpc()` e qual é a raiz. */
function analisaCadeia(expressao) {
  let temConsulta = false;
  let foraDoEscopo = false;
  let no = desembrulha(expressao);
  while (no) {
    if (no.type === 'CallExpression') {
      no = desembrulha(no.callee);
      continue;
    }
    if (no.type === 'MemberExpression') {
      if (!no.computed && no.property.type === 'Identifier') {
        const nome = no.property.name;
        if (nome === 'from' || nome === 'rpc') temConsulta = true;
        if (NAMESPACES_FORA.has(nome)) foraDoEscopo = true;
      }
      no = desembrulha(no.object);
      continue;
    }
    if (no.type === 'Identifier') return { raiz: no.name, temConsulta, foraDoEscopo };
    return { raiz: null, temConsulta, foraDoEscopo };
  }
  return { raiz: null, temConsulta, foraDoEscopo };
}

function pegaErro(padrao) {
  return padrao.properties.some(
    (p) =>
      p.type === 'RestElement' ||
      (p.type === 'Property' &&
        !p.computed &&
        ((p.key.type === 'Identifier' && p.key.name === 'error') ||
          (p.key.type === 'Literal' && p.key.value === 'error')))
  );
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Exige que `error` seja lido ao desestruturar o resultado de uma consulta do Supabase.',
    },
    schema: [
      {
        type: 'object',
        properties: { clientePattern: { type: 'string' } },
        additionalProperties: false,
      },
    ],
    messages: {
      semErro:
        'Resultado do Supabase desestruturado sem `error`: falha de RLS/rede vira `data: null` e a tela segue como se tivesse dado certo. Desestruture `{ data, error }` e trate (ou use `mustSucceed`/`bestEffort`) (E-055).',
    },
  },

  create(context) {
    const opcoes = context.options[0] || {};
    const padraoCliente = new RegExp(opcoes.clientePattern || '^supabase');

    function verifica(padrao, valor) {
      if (!padrao || padrao.type !== 'ObjectPattern') return;
      const v = desembrulha(valor);
      if (!v || v.type !== 'AwaitExpression') return;
      const { raiz, temConsulta, foraDoEscopo } = analisaCadeia(v.argument);
      if (!raiz || !padraoCliente.test(raiz) || !temConsulta || foraDoEscopo) return;
      if (pegaErro(padrao)) return;
      context.report({ node: padrao, messageId: 'semErro' });
    }

    return {
      VariableDeclarator(node) {
        verifica(node.id, node.init);
      },
      AssignmentExpression(node) {
        verifica(node.left, node.right);
      },
    };
  },
};
