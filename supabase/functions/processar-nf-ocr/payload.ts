/**
 * Payloads gravados em `public.notas_fiscais_ocr` pela função `processar-nf-ocr`.
 * Só colunas reais da tabela; status limitado ao CHECK
 * (pendente | processando | processada | erro). A tabela não tem coluna de
 * "criado por" nem de tipo do arquivo, então esses dados não são gravados.
 */

export interface RegistroInicialEntrada {
  empresa_id: string;
  arquivo_url?: string;
  arquivo_nome?: string;
}

export function montarRegistroInicial(d: RegistroInicialEntrada) {
  return {
    empresa_id: d.empresa_id,
    arquivo_url: d.arquivo_url ?? `inline:${d.arquivo_nome ?? 'nf'}`,
    arquivo_nome: d.arquivo_nome,
    status: 'processando' as const,
  };
}

export function montarAtualizacaoErro(mensagem: string) {
  return { status: 'erro' as const, erro_mensagem: mensagem };
}

export function montarAtualizacaoSucesso(dadosExtraidos: Record<string, unknown>) {
  return { status: 'processada' as const, dados_extraidos: dadosExtraidos };
}
