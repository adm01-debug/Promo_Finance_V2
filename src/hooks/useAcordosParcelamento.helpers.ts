// Função utilitária para simular parcelamento
export function simularParcelamento(params: {
  valorOriginal: number;
  descontoPercentual?: number;
  jurosPercentual?: number;
  numeroParcelas: number;
}) {
  const desconto = params.valorOriginal * ((params.descontoPercentual || 0) / 100);
  const valorComDesconto = params.valorOriginal - desconto;
  const juros = valorComDesconto * ((params.jurosPercentual || 0) / 100);
  const valorTotal = valorComDesconto + juros;
  const valorParcela = Math.ceil((valorTotal / params.numeroParcelas) * 100) / 100;

  return {
    valorOriginal: params.valorOriginal,
    desconto,
    juros,
    valorTotal,
    valorParcela,
    numeroParcelas: params.numeroParcelas,
  };
}

/**
 * Traduz o erro bruto de `public.criar_acordo_parcelamento` para o que o
 * usuário precisa fazer. A RPC levanta códigos curtos (`acordo_sem_parcelas`,
 * `forbidden_empresa_access`, `parcelas_nao_gravadas: 2 de 3`…); sem este mapa
 * o toast mostrava só "Erro ao criar acordo de parcelamento" e o operador não
 * tinha como saber se o problema era permissão, dado faltando ou concorrência.
 */
export function mensagemDeFalha(bruta: string): string {
  const chave = bruta.split(':')[0]?.trim() ?? bruta;
  const mapa: Record<string, string> = {
    not_authenticated: 'Sessão expirada. Entre novamente para criar o acordo.',
    forbidden_empresa_access: 'Você não tem acesso à empresa deste acordo.',
    acordo_invalido: 'Dados do acordo incompletos.',
    acordo_sem_parcelas: 'Informe ao menos uma parcela para o acordo.',
    acordo_nao_gravado: 'O acordo não foi gravado — nenhuma alteração foi feita.',
    parcelas_nao_gravadas: 'As parcelas não foram gravadas — o acordo foi desfeito.',
    contas_nao_marcadas:
      'Alguma conta a receber do acordo mudou durante a operação — o acordo foi desfeito. Recarregue e tente de novo.',
  };
  return mapa[chave] ?? bruta;
}
