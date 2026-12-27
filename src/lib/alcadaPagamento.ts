/**
 * Quando um pagamento precisa de aprovação. O banco decide de verdade
 * (`private.contas_pagar_alcada_aprovacao`); aqui a tela só oferece o caminho certo.
 */
export interface ContaDaAlcada {
  valor: number;
  fornecedor_id?: string | null;
}

/** Pagamento a fornecedor passa sempre pela alçada; os demais, a partir da faixa da empresa. */
export function exigeAprovacao(
  conta: ContaDaAlcada,
  config: { ativo?: boolean | null; valor_minimo_aprovacao: number } | null | undefined
): boolean {
  if (conta.fornecedor_id && conta.valor > 0) return true;
  return !!config?.ativo && conta.valor >= config.valor_minimo_aprovacao;
}

const MOTIVOS: Record<string, string> = {
  alcada_insuficiente:
    'Este pagamento passa do limite do analista financeiro: aprova a Diretora Financeira ou um sócio. Contam o total da ordem de compra e o que soma para quem recebe, no dia e em sete dias.',
  ja_assinou: 'Você já assinou este pagamento. Falta a assinatura da outra pessoa.',
  autoaprovacao_nao_permitida: 'Quem lançou ou pediu o pagamento não pode aprová-lo.',
};

/** Recusa da aprovação em português; `mustSucceed` guarda o erro original em `cause`. */
export function mensagemErroAprovacao(error: Error): string {
  const original = (error as { cause?: { message?: string } }).cause?.message ?? error.message;
  return MOTIVOS[original] ?? error.message;
}
