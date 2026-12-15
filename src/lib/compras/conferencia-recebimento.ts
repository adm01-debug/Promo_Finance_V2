// Conferência pedido × recebimento × nota fiscal ANTES de pagar o fornecedor.
//
// Função pura (sem banco, sem relógio, sem efeito colateral): recebe o pedido, o
// recebimento, a nota e os itens reprovados na triagem e devolve o resultado, o
// motivo e o valor que pode ser pago automaticamente. Não libera nem paga nada
// sozinha: quem chama decide o que fazer com o resultado (ver `resultado`).
//
// Não toca na trava de parcela liberada (`private.contas_pagar_exige_parcela_liberada`,
// migration 20261214100100): parcela não liberada continua sem virar "pago" mesmo
// que esta conferência aprove. A conferência só diz QUANTO e SE pode pagar.
//
// Valores em reais entram e saem como `number`; as comparações são feitas em
// centavos inteiros e as de quantidade em aritmética inteira, para não depender
// de ponto flutuante nas bordas (3% vs 3,01%; R$ 0,50 vs R$ 0,51; R$ 50,00 vs R$ 50,01).

// DD-136 (decisão do dono, 08/12/2026): tolerâncias da conferência. Único lugar dos números.
export const TOLERANCIAS_CONFERENCIA = {
  // DD-136 (decisão do dono, 08/12/2026): quantidade recebida ±3% do pedido passa.
  quantidadePercentual: 3,
  // DD-136 (decisão do dono, 08/12/2026): valor unitário ±R$ 0,50 passa.
  valorUnitarioCentavos: 50,
  // DD-136 (decisão do dono, 08/12/2026): valor total ±R$ 50,00 passa.
  valorTotalCentavos: 5000,
  // DD-136 (decisão do dono, 08/12/2026): atraso de até 2 dias só registra.
  atrasoDias: 2,
} as const;

export interface PedidoConferencia {
  quantidade: number;
  valorUnitario: number;
  /** Se omitido, `quantidade × valorUnitario`. */
  valorTotal?: number;
  /** Data prevista de entrega, `AAAA-MM-DD`. */
  dataPrevista?: string | null;
}

export interface RecebimentoConferencia {
  quantidade: number;
  /** Data do recebimento, `AAAA-MM-DD`. */
  dataRecebimento?: string | null;
}

export interface NotaFiscalConferencia {
  valorUnitario: number;
  valorTotal: number;
}

export type ResultadoConferencia =
  /** Tudo dentro da tolerância: pode pagar `valorAPagar` automaticamente. */
  | 'aprovado'
  /** Recebido a menos além da tolerância: paga só o recebido (`valorAPagar`). */
  | 'falta'
  /** Recebido a mais além da tolerância: paga o pedido; a sobra fica para "cliente decide ou devolve". */
  | 'sobra'
  /** Fora de alguma tolerância: não paga automático, vai para revisão humana. */
  | 'revisao'
  /** Nota acima do pedido além da tolerância: pagamento bloqueado. */
  | 'bloqueado';

export interface ConferenciaRecebimento {
  resultado: ResultadoConferencia;
  motivos: string[];
  /** Reais. 0 em `revisao` e `bloqueado`. */
  valorAPagar: number;
  /** Quantidade recebida a mais além da tolerância (só em `sobra`): "cliente decide ou devolve". */
  sobraQuantidade: number;
  /** Quantidade recebida a menos além da tolerância (só em `falta`). */
  faltaQuantidade: number;
  /** Dias de atraso na entrega (0 se no prazo ou sem datas). Dentro da tolerância só registra. */
  atrasoDias: number;
  /** Reprovados na triagem: viram crédito com o fornecedor (reais) e reposição (quantidade). Não são pagos. */
  creditoFornecedor: number;
  reposicaoQuantidade: number;
}

const MS_DIA = 86_400_000;

function paraCentavos(reais: number): number {
  return Math.round(reais * 100);
}

function deCentavos(centavos: number): number {
  return centavos / 100;
}

function diasEntre(inicio: string, fim: string): number | null {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inicio);
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fim);
  if (!m1 || !m2) return null;
  const t1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const t2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  return Math.round((t2 - t1) / MS_DIA);
}

function inteiroNaoNegativo(n: number): boolean {
  return Number.isInteger(n) && n >= 0;
}

function finitoNaoNegativo(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

/**
 * Confere pedido × recebimento × nota ANTES de pagar o fornecedor (DD-136).
 *
 * Precedência: `bloqueado` > `revisao` > `falta`/`sobra` > `aprovado`.
 * Dado inválido (negativo, não finito, quantidade fracionada, data fora do
 * formato) nunca paga: cai em `revisao` com o motivo.
 */
export function conferirRecebimento(entrada: {
  pedido: PedidoConferencia;
  recebimento: RecebimentoConferencia;
  nota: NotaFiscalConferencia;
  /** Quantidade reprovada na triagem. Padrão 0. */
  reprovados?: number;
}): ConferenciaRecebimento {
  const { pedido, recebimento, nota } = entrada;
  const reprovados = entrada.reprovados ?? 0;
  const tol = TOLERANCIAS_CONFERENCIA;

  const vazio = (
    resultado: ResultadoConferencia,
    motivos: string[],
    extra: Partial<ConferenciaRecebimento> = {}
  ): ConferenciaRecebimento => ({
    resultado,
    motivos,
    valorAPagar: 0,
    sobraQuantidade: 0,
    faltaQuantidade: 0,
    atrasoDias: 0,
    creditoFornecedor: 0,
    reposicaoQuantidade: 0,
    ...extra,
  });

  const dadosValidos =
    inteiroNaoNegativo(pedido.quantidade) &&
    pedido.quantidade > 0 &&
    inteiroNaoNegativo(recebimento.quantidade) &&
    inteiroNaoNegativo(reprovados) &&
    reprovados <= recebimento.quantidade &&
    finitoNaoNegativo(pedido.valorUnitario) &&
    finitoNaoNegativo(nota.valorUnitario) &&
    finitoNaoNegativo(nota.valorTotal) &&
    (pedido.valorTotal === undefined || finitoNaoNegativo(pedido.valorTotal));
  if (!dadosValidos) {
    return vazio('revisao', [
      'Dados da conferência inválidos (valor ou quantidade negativa, fracionada ou maior que o recebido).',
    ]);
  }

  const pedidoUnit = paraCentavos(pedido.valorUnitario);
  const notaUnit = paraCentavos(nota.valorUnitario);
  const notaTotal = paraCentavos(nota.valorTotal);
  const pedidoTotal =
    pedido.valorTotal === undefined
      ? pedidoUnit * pedido.quantidade
      : paraCentavos(pedido.valorTotal);

  const motivos: string[] = [];
  let bloqueado = false;
  let revisao = false;

  // Atraso: até 2 dias só registra; acima disso está fora da tolerância (revisão).
  let atrasoDias = 0;
  if (pedido.dataPrevista && recebimento.dataRecebimento) {
    const dias = diasEntre(pedido.dataPrevista, recebimento.dataRecebimento);
    if (dias === null) {
      revisao = true;
      motivos.push('Data prevista ou de recebimento fora do formato AAAA-MM-DD.');
    } else if (dias > 0) {
      atrasoDias = dias;
      if (dias <= tol.atrasoDias) {
        motivos.push(
          `Atraso de ${dias} dia(s) na entrega: só registrado (tolerância de ${tol.atrasoDias}).`
        );
      } else {
        revisao = true;
        motivos.push(
          `Atraso de ${dias} dia(s) na entrega: acima da tolerância de ${tol.atrasoDias} dias.`
        );
      }
    }
  }

  // Valor unitário da nota × pedido: acima da tolerância bloqueia; abaixo vai para revisão.
  const difUnit = notaUnit - pedidoUnit;
  if (difUnit > tol.valorUnitarioCentavos) {
    bloqueado = true;
    motivos.push('Nota com valor unitário acima do pedido além de R$ 0,50.');
  } else if (difUnit < -tol.valorUnitarioCentavos) {
    revisao = true;
    motivos.push('Nota com valor unitário abaixo do pedido além de R$ 0,50.');
  }

  // Valor total da nota × pedido. Em falta a nota pode faturar só o recebido; por isso o
  // limite inferior é o menor entre o total do pedido e o total do recebido ao preço do pedido.
  const difTotal = notaTotal - pedidoTotal;
  if (difTotal > tol.valorTotalCentavos) {
    bloqueado = true;
    motivos.push('Nota com valor total acima do pedido além de R$ 50,00.');
  } else {
    const totalRecebidoAoPrecoDoPedido = pedidoUnit * recebimento.quantidade;
    const piso = Math.min(pedidoTotal, totalRecebidoAoPrecoDoPedido) - tol.valorTotalCentavos;
    if (notaTotal < piso) {
      revisao = true;
      motivos.push('Nota com valor total abaixo do pedido/recebido além de R$ 50,00.');
    }
  }

  // Quantidade: ±3% do pedido passa (aritmética inteira: |dif| × 100 ≤ 3 × pedido).
  const difQtd = recebimento.quantidade - pedido.quantidade;
  const foraDaToleranciaQtd = Math.abs(difQtd) * 100 > tol.quantidadePercentual * pedido.quantidade;
  const falta = foraDaToleranciaQtd && difQtd < 0;
  const sobra = foraDaToleranciaQtd && difQtd > 0;

  // Quantidade paga: dentro da tolerância paga o pedido; falta paga o recebido; sobra paga o pedido.
  // Reprovados na triagem nunca são pagos (viram crédito + reposição).
  const baseQtd = falta ? recebimento.quantidade : pedido.quantidade;
  const qtdPaga = Math.max(0, baseQtd - reprovados);

  if (reprovados > 0) {
    motivos.push(
      `${reprovados} item(ns) reprovado(s) na triagem: crédito com o fornecedor e reposição, sem pagamento.`
    );
  }

  const creditoFornecedor = deCentavos(reprovados * notaUnit);
  const comReprovados = { creditoFornecedor, reposicaoQuantidade: reprovados, atrasoDias };

  if (bloqueado) {
    return vazio('bloqueado', motivos, comReprovados);
  }
  if (revisao) {
    return vazio('revisao', motivos, comReprovados);
  }

  // Paga a nota inteira só quando nada foi cortado (sem falta, sem sobra, sem reprovados); senão, qtdPaga × unitário
  // da nota, nunca acima do total da nota.
  const semCorte = !falta && !sobra && reprovados === 0;
  const aPagarCentavos = semCorte ? notaTotal : Math.min(qtdPaga * notaUnit, notaTotal);

  if (falta) {
    motivos.push(`Faltam ${-difQtd} unidade(s) além de 3%: paga só o recebido.`);
    return vazio('falta', motivos, {
      ...comReprovados,
      valorAPagar: deCentavos(aPagarCentavos),
      faltaQuantidade: -difQtd,
    });
  }
  if (sobra) {
    motivos.push(
      `Sobram ${difQtd} unidade(s) além de 3%: cliente decide ou devolve; sobra não é paga.`
    );
    return vazio('sobra', motivos, {
      ...comReprovados,
      valorAPagar: deCentavos(aPagarCentavos),
      sobraQuantidade: difQtd,
    });
  }

  return vazio('aprovado', motivos, { ...comReprovados, valorAPagar: deCentavos(aPagarCentavos) });
}
