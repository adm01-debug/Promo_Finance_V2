/**
 * E723 - atraso do cliente na venda. O banco decide a trava
 * (`public.pode_vender_para`, `public.cliente_situacao_credito`); aqui a tela so
 * mostra a faixa, o que a venda exige e quem liberou a excecao.
 */
export type FaixaAtraso = 0 | 1 | 15 | 30 | 45;

// Faixa 1 (ate 14 dias) nao trava: so avisa o vendedor. A condicao continua "normal".
export const CONDICAO_POR_FAIXA: Record<FaixaAtraso, string> = {
  0: 'normal',
  1: 'normal',
  15: 'paga_antes_de_entregar',
  30: 'paga_tudo_antes_de_produzir',
  45: 'sem_pedido_novo_sem_acordo',
};

export const CONDICAO_LEGIVEL: Record<string, string> = {
  normal: 'Cliente em dia',
  paga_antes_de_entregar: 'Pagar antes de entregar',
  paga_tudo_antes_de_produzir: 'Pagar tudo antes de produzir',
  sem_pedido_novo_sem_acordo: 'Nenhum pedido novo sem acordo',
};

export interface SituacaoCredito {
  id: string;
  empresa_id: string;
  cliente_id: string;
  cliente_nome: string;
  pedido_numero: string;
  dias_atraso: number | null;
  faixa: FaixaAtraso;
  condicao: string;
  saldo_devedor: number | string | null;
  qtd_titulos_abertos: number | null;
  vencimento_mais_antigo: string | null;
  vendedor_avisar: boolean | null;
  calculado_em: string | null;
}

export interface VendaExcecao {
  id: string;
  empresa_id: string;
  cliente_id: string | null;
  cliente_nome: string;
  pedido_numero: string;
  faixa: FaixaAtraso;
  precisa_de_dono: boolean;
  liberado_por: string;
  dono_liberou: string | null;
  justificativa: string;
  liberado_em: string;
  validade_ate: string;
  revogado_em: string | null;
}

export interface ResultadoPodeVender {
  liberado: boolean;
  faixa: FaixaAtraso;
  dias_atraso: number;
  condicao: string;
  cliente_nome?: string;
  pode_vender: boolean;
  precisa_do_dono?: boolean;
  excecao_id?: string | null;
  excecao_liberada_por?: string | null;
  excecao_dono?: string | null;
  excecao_validade?: string | null;
  aviso_vendedor?: boolean;
}

export function faixaDoAtraso(dias: number | null | undefined): FaixaAtraso {
  const d = Math.max(0, Math.floor(Number(dias ?? 0)));
  if (d >= 45) return 45;
  if (d >= 30) return 30;
  if (d >= 15) return 15;
  if (d >= 1) return 1;
  return 0;
}

export function condicaoDoAtraso(dias: number | null | undefined): string {
  return CONDICAO_POR_FAIXA[faixaDoAtraso(dias)];
}

export function precisaSegundaAssinatura(faixa: FaixaAtraso, donoLibero: boolean): boolean {
  return faixa === 45 && !donoLibero;
}

export function excecaoVencida(
  validadeAte: string | null | undefined,
  agora: Date = new Date()
): boolean {
  if (!validadeAte) return false;
  const fim = new Date(validadeAte).getTime();
  if (Number.isNaN(fim)) return false;
  return fim <= agora.getTime();
}

export function excecaoValeAgora(
  excecao: VendaExcecao | null | undefined,
  agora: Date = new Date()
): boolean {
  if (!excecao) return false;
  if (excecao.revogado_em) return false;
  if (excecaoVencida(excecao.validade_ate, agora)) return false;
  // Faixa 45 exige a segunda assinatura mesmo na linha gravada antes de o
  // pedido chegar aos 45 dias (o CHECK admite a pendencia; a trava nao).
  if (faixaDoAtraso(excecao.faixa) === 45) return !!excecao.dono_liberou;
  return excecao.precisa_de_dono ? !!excecao.dono_liberou : true;
}

export function textoDaTrava(resultado: ResultadoPodeVender | null | undefined): string {
  if (!resultado) return '';
  if (resultado.faixa === 0) return 'Cliente em dia: venda liberada.';
  if (resultado.faixa === 1)
    return 'Cliente com atraso de ate 14 dias: venda liberada, avise o vendedor.';
  const base = CONDICAO_LEGIVEL[resultado.condicao] ?? resultado.condicao;
  if (resultado.liberado)
    return `${base} - excecao valida ate ${resultado.excecao_validade ?? '-'}.`;
  if (resultado.precisa_do_dono) return `${base} - falta a assinatura do dono.`;
  return `${base} - falta a liberacao da Diretoria Financeira.`;
}

export function mensagemDoErroDaExcecao(mensagem: string | null | undefined): string {
  const m = (mensagem ?? '').toLowerCase();
  if (m.includes('excecao_ja_liberada'))
    return 'Este pedido ja esta liberado: outra pessoa precisa assinar.';
  if (m.includes('ja_liberou'))
    return 'Voce ja liberou este pedido: a mesma pessoa nao assina duas vezes.';
  if (m.includes('excecao_vencida'))
    return 'A liberacao deste pedido venceu: revogue e libere de novo.';
  if (m.includes('justificativa_obrigatoria')) return 'Escreva a justificativa da liberacao.';
  if (m.includes('cliente_em_dia')) return 'O cliente nao esta em atraso neste pedido.';
  if (m.includes('sem_permissao')) return 'Quem libera e a Diretoria Financeira (ou o dono).';
  if (m.includes('motivo_obrigatorio')) return 'Escreva o motivo da revogacao.';
  if (m.includes('validade_invalida')) return 'A validade vai de 1 a 30 dias.';
  return 'Nao foi possivel concluir: ' + (mensagem ?? 'erro desconhecido');
}
