/**
 * Regra ESLint: no-unchecked-supabase-result (E-055)
 *
 * Irmã de `no-floating-supabase-write`, para leituras. O cliente do Supabase
 * não lança: `const { data } = await supabase.from(x).select()` sem pegar
 * `error` transforma RLS negada, timeout ou coluna inexistente em `data:
 * null` — e a tela mostra "nenhum registro", saldo zero ou segue o fluxo
 * como se a leitura tivesse dado certo.
 *
 * Reportado, para o resultado de uma cadeia PostgREST (`<cliente>.from(...)…`
 * ou `<cliente>.rpc(...)…`):
 * - desestruturação de objeto do resultado aguardado sem `error` (nem
 *   `...resto`);
 * - resultado guardado numa variável (`const r = await …`) cujo `r.data` /
 *   `r.count` é lido sem nenhuma leitura de `r.error`;
 * - os mesmos dois casos em cada posição de
 *   `const [a, b] = await Promise.all([consulta1, consulta2])`;
 * - o parâmetro do callback de `consulta.then(({ data }) => …)` /
 *   `.then((r) => r.data)`.
 * Variável repassada inteira (`return r`, `mustSucceed(r)`) não é reportada:
 * quem recebe decide. Auth, Storage e Functions ficam de fora — têm contratos
 * próprios.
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

/** `true` se a expressão (sem `await`) é uma consulta PostgREST do cliente. */
function ehConsulta(expressao, padraoCliente) {
  const e = desembrulha(expressao);
  if (!e) return false;
  // `cond ? supabase.from(...)... : Promise.resolve({ data: [], error: null })`
  if (e.type === 'ConditionalExpression') {
    return ehConsulta(e.consequent, padraoCliente) || ehConsulta(e.alternate, padraoCliente);
  }
  const { raiz, temConsulta, foraDoEscopo } = analisaCadeia(e);
  return Boolean(raiz && padraoCliente.test(raiz) && temConsulta && !foraDoEscopo);
}

/** Sobe pelos invólucros de tipo/opcional (`r!.data`, `(r as X).data`). */
function sobeInvolucros(no) {
  let atual = no;
  while (
    atual.parent &&
    (atual.parent.type === 'TSAsExpression' ||
      atual.parent.type === 'TSNonNullExpression' ||
      atual.parent.type === 'TSSatisfiesExpression')
  ) {
    atual = atual.parent;
  }
  return atual;
}

/**
 * Classifica os usos de uma variável que guarda o resultado inteiro:
 * `{ usaDado, leErro, repassa }`.
 */
function usosDaVariavel(variavel) {
  let usaDado = false;
  let leErro = false;
  let repassa = false;
  for (const ref of variavel.references) {
    if (ref.init || ref.isWriteOnly()) continue;
    const alvo = sobeInvolucros(ref.identifier);
    const pai = alvo.parent;
    if (pai && pai.type === 'MemberExpression' && pai.object === alvo && !pai.computed) {
      const nome = pai.property.name;
      if (nome === 'error') leErro = true;
      else if (nome === 'data' || nome === 'count') usaDado = true;
      continue;
    }
    if (pai && pai.type === 'MemberExpression' && pai.object === alvo && pai.computed) {
      repassa = true;
      continue;
    }
    repassa = true;
  }
  return { usaDado, leErro, repassa };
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
        'Resultado do Supabase lido sem `error`: falha de RLS/rede vira `data: null` e a tela segue como se tivesse dado certo. Leia `error` (`{ data, error }` ou `r.error`) e trate (ou use `mustSucceed`/`bestEffort`) (E-055).',
    },
  },

  create(context) {
    const opcoes = context.options[0] || {};
    const padraoCliente = new RegExp(opcoes.clientePattern || '^supabase');
    const fonte = context.sourceCode ?? context.getSourceCode();

    /** Verifica o alvo (padrão ou identificador) que recebe um resultado de consulta. */
    function verificaAlvo(alvo, declarador) {
      if (!alvo) return;
      if (alvo.type === 'ObjectPattern') {
        if (!pegaErro(alvo)) context.report({ node: alvo, messageId: 'semErro' });
        return;
      }
      if (alvo.type === 'Identifier' && declarador) {
        const variavel = fonte.getDeclaredVariables(declarador).find((v) => v.name === alvo.name);
        if (!variavel) return;
        const { usaDado, leErro, repassa } = usosDaVariavel(variavel);
        if (usaDado && !leErro && !repassa) {
          context.report({ node: alvo, messageId: 'semErro' });
        }
      }
    }

    function verifica(padrao, valor, declarador) {
      if (!padrao) return;
      const v = desembrulha(valor);
      if (!v || v.type !== 'AwaitExpression') return;
      const arg = desembrulha(v.argument);

      // const [a, b] = await Promise.all([consulta1, consulta2])
      if (
        padrao.type === 'ArrayPattern' &&
        arg &&
        arg.type === 'CallExpression' &&
        arg.callee.type === 'MemberExpression' &&
        !arg.callee.computed &&
        arg.callee.object.type === 'Identifier' &&
        arg.callee.object.name === 'Promise' &&
        arg.callee.property.name === 'all' &&
        arg.arguments[0] &&
        arg.arguments[0].type === 'ArrayExpression'
      ) {
        const itens = arg.arguments[0].elements;
        padrao.elements.forEach((el, i) => {
          const item = itens[i];
          if (!el || !item || item.type === 'SpreadElement') return;
          const consulta = desembrulha(item);
          const semAwait =
            consulta && consulta.type === 'AwaitExpression' ? consulta.argument : consulta;
          if (!ehConsulta(semAwait, padraoCliente)) return;
          verificaAlvo(el, declarador);
        });
        return;
      }

      if (padrao.type !== 'ObjectPattern' && padrao.type !== 'Identifier') return;
      if (!ehConsulta(arg, padraoCliente)) return;
      verificaAlvo(padrao, declarador);
    }

    return {
      VariableDeclarator(node) {
        verifica(node.id, node.init, node);
      },
      AssignmentExpression(node) {
        if (node.left.type === 'ObjectPattern') verifica(node.left, node.right, null);
      },
      // consulta.then(({ data }) => …) / consulta.then((r) => r.data)
      CallExpression(node) {
        const callee = node.callee;
        if (
          callee.type !== 'MemberExpression' ||
          callee.computed ||
          callee.property.name !== 'then' ||
          !ehConsulta(callee.object, padraoCliente)
        ) {
          return;
        }
        const cb = node.arguments[0];
        if (!cb || (cb.type !== 'ArrowFunctionExpression' && cb.type !== 'FunctionExpression')) {
          return;
        }
        const param = cb.params[0];
        if (!param) return;
        verificaAlvo(param, cb);
      },
    };
  },
};
