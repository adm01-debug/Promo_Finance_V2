/**
 * Regra ESLint: no-raw-white-alpha (E-141)
 *
 * `border-white/10`, `ring-white/5`, `bg-white/5`, `text-white/70`... só
 * aparecem no tema escuro: no claro viram branco sobre branco (borda e trilho
 * invisíveis, texto ilegível). Use os tokens que trocam com o tema:
 *   - linhas/bordas/anéis/divisores: `border-line` (≈ white/5-7) e
 *     `border-line-2` (≈ white/10-13) - mesmo para ring-/divide-/bg-;
 *   - texto: `text-foreground/NN` ou `text-muted-foreground`.
 * Prefixo `dark:` continua permitido (já é condicional ao tema escuro).
 * Gradientes (`from-/via-/to-white/NN`) ficam de fora: costumam ser brilho
 * decorativo sobre superfície fixa.
 */

const PADRAO =
  /(?<![\w/-])((?:[\w-]+(?:\[[^\]\s]*\])?:)*)(border|divide|ring|bg|text)(-[trblxy])?-white\/\d+/g;

function verifica(context, node, texto) {
  if (typeof texto !== 'string' || !texto.includes('-white/')) return;
  for (const m of texto.matchAll(PADRAO)) {
    if ((m[1] || '').split(':').includes('dark')) continue;
    context.report({ node, messageId: 'branco', data: { classe: m[0] } });
  }
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'Proíbe white/NN cru (some no tema claro); use border-line etc.' },
    schema: [],
    messages: {
      branco:
        "'{{classe}}' some no tema claro. Use border-line/border-line-2 (ring-/divide-/bg-) ou text-foreground/NN; ou prefixe com dark:.",
    },
  },
  create(context) {
    return {
      Literal(node) {
        verifica(context, node, node.value);
      },
      TemplateElement(node) {
        verifica(context, node, node.value && node.value.cooked);
      },
    };
  },
};
