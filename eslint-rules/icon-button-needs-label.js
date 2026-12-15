/**
 * Regra ESLint: icon-button-needs-label (E-093)
 *
 * `<Button size="icon">` renderiza só um ícone: sem nome acessível o leitor de
 * tela anuncia apenas "botão", e quem navega por voz não tem como chamá-lo.
 *
 * Todo `<Button>` cujo `size` começa com `icon` precisa de um destes:
 *   - `aria-label`, `aria-labelledby` ou `title` no próprio Button
 *     (ou no filho, quando `asChild`);
 *   - um filho com a classe `sr-only` (texto só para leitor de tela);
 *   - texto visível entre os filhos.
 *
 * Spread de props (`{...props}`) pode trazer o nome — nesse caso a regra não
 * julga.
 */

const ATRIBUTOS_DE_NOME = new Set(['aria-label', 'aria-labelledby', 'title']);

function nomeDoElemento(no) {
  const n = no.name;
  if (n.type === 'JSXIdentifier') return n.name;
  if (n.type === 'JSXMemberExpression') return n.property.name;
  return null;
}

function valorLiteral(valor) {
  if (!valor) return null;
  if (valor.type === 'Literal') return [valor.value];
  if (valor.type === 'JSXExpressionContainer') return literaisDe(valor.expression);
  return null;
}

function literaisDe(expr) {
  if (!expr) return [];
  if (expr.type === 'Literal') return [expr.value];
  if (expr.type === 'TemplateLiteral' && expr.expressions.length === 0) {
    return [expr.quasis[0].value.cooked];
  }
  if (expr.type === 'ConditionalExpression') {
    return [...literaisDe(expr.consequent), ...literaisDe(expr.alternate)];
  }
  if (expr.type === 'LogicalExpression') return literaisDe(expr.right);
  return [];
}

function ehTamanhoIcone(abertura) {
  const attr = abertura.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === 'size');
  if (!attr) return false;
  const valores = valorLiteral(attr.value) || [];
  return valores.some((v) => typeof v === 'string' && v.startsWith('icon'));
}

function temAtributoDeNome(abertura) {
  return abertura.attributes.some(
    (a) => a.type === 'JSXSpreadAttribute' || ATRIBUTOS_DE_NOME.has(a.name && a.name.name)
  );
}

/** Expressão filha que pode render texto (não só JSX/ícone). */
function expressaoPodeSerTexto(expr) {
  if (!expr || expr.type === 'JSXEmptyExpression') return false;
  if (expr.type === 'JSXElement' || expr.type === 'JSXFragment') return temNome(expr);
  if (expr.type === 'ConditionalExpression') {
    return expressaoPodeSerTexto(expr.consequent) || expressaoPodeSerTexto(expr.alternate);
  }
  if (expr.type === 'LogicalExpression') return expressaoPodeSerTexto(expr.right);
  if (expr.type === 'Literal') return typeof expr.value === 'string' && expr.value.trim() !== '';
  // Identificador, chamada, template etc.: pode ser texto — não acusa.
  return true;
}

/** Algum descendente fornece nome (texto, sr-only ou atributo de nome). */
function temNome(no, sourceCode) {
  const filhos = no.children || [];
  for (const filho of filhos) {
    if (filho.type === 'JSXText' && filho.value.trim() !== '') return true;
    if (filho.type === 'JSXExpressionContainer' && expressaoPodeSerTexto(filho.expression)) {
      return true;
    }
    if (filho.type === 'JSXElement') {
      const abertura = filho.openingElement;
      const classe = abertura.attributes.find(
        (a) => a.type === 'JSXAttribute' && a.name.name === 'className'
      );
      if (classe && /\bsr-only\b/.test(textoDe(classe))) return true;
      if (
        abertura.attributes.some((a) => a.type === 'JSXAttribute' && a.name.name === 'aria-label')
      ) {
        return true;
      }
      if (temNome(filho, sourceCode)) return true;
    }
    if (filho.type === 'JSXFragment' && temNome(filho, sourceCode)) return true;
  }
  return false;
}

let fonte = null;
function textoDe(no) {
  return fonte ? fonte.getText(no) : '';
}

export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Exige nome acessível (aria-label, title ou filho sr-only) em <Button size="icon">.',
    },
    schema: [],
    messages: {
      semNome:
        'Botão só com ícone sem nome acessível: o leitor de tela anuncia apenas "botão". Adicione `aria-label="..."` (ou um filho `<span className="sr-only">...</span>`).',
    },
  },

  create(context) {
    fonte = context.sourceCode || context.getSourceCode();
    return {
      JSXElement(node) {
        const abertura = node.openingElement;
        if (nomeDoElemento(abertura) !== 'Button') return;
        if (!ehTamanhoIcone(abertura)) return;
        if (temAtributoDeNome(abertura)) return;

        const asChild = abertura.attributes.some(
          (a) => a.type === 'JSXAttribute' && a.name.name === 'asChild'
        );
        if (asChild) {
          const filho = node.children.find((c) => c.type === 'JSXElement');
          if (filho && temAtributoDeNome(filho.openingElement)) return;
        }
        if (temNome(node)) return;

        context.report({ node: abertura, messageId: 'semNome' });
      },
    };
  },
};
