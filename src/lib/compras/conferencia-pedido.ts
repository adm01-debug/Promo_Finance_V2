// Conferência pedido × recebimento × nota de um pedido INTEIRO: aplica
// `conferirRecebimento` item a item (DD-136) e junta o resultado.
//
// A precedência do pedido é a mesma do item: bloqueado > revisao > falta >
// sobra > aprovado. Item sem conferência informada não é aprovado por omissão:
// entra como `revisao` ("não conferido"), para nada ser pago sem número.

import {
  conferirRecebimento,
  type ConferenciaRecebimento,
  type ResultadoConferencia,
} from './conferencia-recebimento';

/** Item do pedido como o Finance já guarda (`itens_pedido_compra`). */
export interface ItemPedidoConferencia {
  id: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal?: number;
}

/** O que chegou e o que a nota diz, por item. */
export interface ConferenciaItemInformada {
  quantidadeRecebida: number;
  valorUnitarioNota: number;
  valorTotalNota: number;
  reprovados?: number;
}

export interface ConferenciaPedido {
  resultado: ResultadoConferencia;
  /** Item a item, na ordem do pedido. */
  itens: Array<ConferenciaRecebimento & { id: string }>;
  valorAPagar: number;
  sobraQuantidade: number;
  faltaQuantidade: number;
  atrasoDias: number;
  creditoFornecedor: number;
  reposicaoQuantidade: number;
  motivos: string[];
}

const PRECEDENCIA: ResultadoConferencia[] = ['bloqueado', 'revisao', 'falta', 'sobra', 'aprovado'];

export function conferirPedido(entrada: {
  itens: ItemPedidoConferencia[];
  conferenciaPorItem: Record<string, ConferenciaItemInformada | undefined>;
  dataPrevista?: string | null;
  dataRecebimento?: string | null;
}): ConferenciaPedido {
  const { itens, conferenciaPorItem } = entrada;

  const porItem = itens.map((item) => {
    const informada = conferenciaPorItem[item.id];
    if (!informada) {
      return {
        id: item.id,
        resultado: 'revisao' as const,
        motivos: ['Item não conferido: informe o recebimento e a nota antes de pagar.'],
        valorAPagar: 0,
        sobraQuantidade: 0,
        faltaQuantidade: 0,
        atrasoDias: 0,
        creditoFornecedor: 0,
        reposicaoQuantidade: 0,
      };
    }
    const conferencia = conferirRecebimento({
      pedido: {
        quantidade: item.quantidade,
        valorUnitario: item.valorUnitario,
        valorTotal: item.valorTotal,
        dataPrevista: entrada.dataPrevista ?? null,
      },
      recebimento: {
        quantidade: informada.quantidadeRecebida,
        dataRecebimento: entrada.dataRecebimento ?? null,
      },
      nota: {
        valorUnitario: informada.valorUnitarioNota,
        valorTotal: informada.valorTotalNota,
      },
      reprovados: informada.reprovados,
    });
    return { id: item.id, ...conferencia };
  });

  const resultados = porItem.map((i) => i.resultado);
  const resultado =
    PRECEDENCIA.find((r) => resultados.includes(r)) ?? ('aprovado' as ResultadoConferencia);

  type CampoNumerico =
    | 'valorAPagar'
    | 'sobraQuantidade'
    | 'faltaQuantidade'
    | 'creditoFornecedor'
    | 'reposicaoQuantidade';
  const somar = (campo: CampoNumerico) =>
    porItem.reduce((total, item) => total + Number(item[campo] ?? 0), 0);

  // Em revisao/bloqueado nada e pago automatico, mesmo que outro item esteja
  // apenas em falta: quem decide o pagamento e a revisao humana.
  const pagaAutomatico = resultado !== 'revisao' && resultado !== 'bloqueado';

  return {
    resultado,
    itens: porItem,
    valorAPagar: pagaAutomatico ? Number(somar('valorAPagar').toFixed(2)) : 0,
    sobraQuantidade: somar('sobraQuantidade'),
    faltaQuantidade: somar('faltaQuantidade'),
    atrasoDias: Math.max(0, ...porItem.map((item) => item.atrasoDias)),
    creditoFornecedor: Number(somar('creditoFornecedor').toFixed(2)),
    reposicaoQuantidade: somar('reposicaoQuantidade'),
    motivos: porItem.flatMap((item) => item.motivos),
  };
}
