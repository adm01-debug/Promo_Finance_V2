// Conferência pedido × recebimento × nota antes de marcar o pedido como recebido
// (DD-136). Mostra o que pode ser pago e o que vai para revisão; não grava nada.

import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency } from '@/lib/formatters';
import {
  conferirPedido,
  type ConferenciaPedido,
  type ItemPedidoConferencia,
} from '@/lib/compras/conferencia-pedido';
import type { ResultadoConferencia } from '@/lib/compras/conferencia-recebimento';

type ItemPedido = ItemPedidoConferencia & { descricao: string };

interface ConferenciaRecebimentoProps {
  itens: ItemPedido[];
  dataPrevista: string | null;
  onResultado: (resultado: ConferenciaPedido) => void;
}

interface LinhaInformada {
  quantidadeRecebida: string;
  valorUnitarioNota: string;
  valorTotalNota: string;
  reprovados: string;
}

const RESULTADO_LABEL: Record<ResultadoConferencia, string> = {
  aprovado: 'Aprovado — pode pagar',
  falta: 'Falta além de 3% — paga só o recebido',
  sobra: 'Sobra além de 3% — cliente decide ou devolve',
  revisao: 'Revisão humana — não paga automático',
  bloqueado: 'Bloqueado — nota acima do pedido',
};

export function ConferenciaRecebimento({
  itens,
  dataPrevista,
  onResultado,
}: ConferenciaRecebimentoProps) {
  const hoje = new Date().toISOString().slice(0, 10);
  const [dataRecebimento, setDataRecebimento] = useState(hoje);
  const [linhas, setLinhas] = useState<Record<string, LinhaInformada>>(() =>
    Object.fromEntries(
      itens.map((item) => [
        item.id,
        {
          quantidadeRecebida: String(item.quantidade),
          valorUnitarioNota: String(item.valorUnitario),
          valorTotalNota: String(
            item.valorTotal ?? Number((item.quantidade * item.valorUnitario).toFixed(2))
          ),
          reprovados: '0',
        },
      ])
    )
  );

  const conferencia = useMemo(
    () =>
      conferirPedido({
        itens,
        dataPrevista,
        dataRecebimento,
        conferenciaPorItem: Object.fromEntries(
          itens.map((item) => {
            const linha = linhas[item.id];
            return [
              item.id,
              {
                quantidadeRecebida: Number(linha?.quantidadeRecebida),
                valorUnitarioNota: Number(linha?.valorUnitarioNota),
                valorTotalNota: Number(linha?.valorTotalNota),
                reprovados: Number(linha?.reprovados || 0),
              },
            ];
          })
        ),
      }),
    [itens, dataPrevista, dataRecebimento, linhas]
  );

  useEffect(() => {
    onResultado(conferencia);
  }, [conferencia, onResultado]);

  const alterar = (id: string, campo: keyof LinhaInformada, valor: string) =>
    setLinhas((atual) => {
      const base = atual[id] ?? {
        quantidadeRecebida: '',
        valorUnitarioNota: '',
        valorTotalNota: '',
        reprovados: '0',
      };
      return { ...atual, [id]: { ...base, [campo]: valor } };
    });

  const aprovadoParaPagar =
    conferencia.resultado === 'aprovado' ||
    conferencia.resultado === 'falta' ||
    conferencia.resultado === 'sobra';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Label htmlFor="data-recebimento">Data do recebimento</Label>
          <Input
            id="data-recebimento"
            type="date"
            className="w-44"
            value={dataRecebimento}
            onChange={(evento) => setDataRecebimento(evento.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          <Badge
            className={
              aprovadoParaPagar
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                : 'bg-destructive/10 text-destructive border-destructive/20'
            }
          >
            {RESULTADO_LABEL[conferencia.resultado]}
          </Badge>
          <div className="text-right">
            <div className="text-[10px] uppercase font-bold text-muted-foreground">Pode pagar</div>
            <div className="font-black text-primary">{formatCurrency(conferencia.valorAPagar)}</div>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Item', 'Qtd pedida', 'Qtd recebida', 'Unit. NF', 'Total NF', 'Reprovados'].map(
                (titulo) => (
                  <th
                    key={titulo}
                    className="p-2 text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/60"
                  >
                    {titulo}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {itens.map((item) => {
              const linha = linhas[item.id];
              return (
                <tr key={item.id}>
                  <td className="p-2">{item.descricao}</td>
                  <td className="p-2 text-muted-foreground">{item.quantidade}</td>
                  <td className="p-2">
                    <Input
                      aria-label={`Quantidade recebida de ${item.descricao}`}
                      type="number"
                      min={0}
                      step={1}
                      className="w-24"
                      value={linha?.quantidadeRecebida ?? ''}
                      onChange={(evento) =>
                        alterar(item.id, 'quantidadeRecebida', evento.target.value)
                      }
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={`Valor unitário da nota de ${item.descricao}`}
                      type="number"
                      min={0}
                      step="0.01"
                      className="w-28"
                      value={linha?.valorUnitarioNota ?? ''}
                      onChange={(evento) =>
                        alterar(item.id, 'valorUnitarioNota', evento.target.value)
                      }
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={`Valor total da nota de ${item.descricao}`}
                      type="number"
                      min={0}
                      step="0.01"
                      className="w-28"
                      value={linha?.valorTotalNota ?? ''}
                      onChange={(evento) => alterar(item.id, 'valorTotalNota', evento.target.value)}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={`Itens reprovados de ${item.descricao}`}
                      type="number"
                      min={0}
                      step={1}
                      className="w-24"
                      value={linha?.reprovados ?? ''}
                      onChange={(evento) => alterar(item.id, 'reprovados', evento.target.value)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {conferencia.motivos.length > 0 && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {conferencia.motivos.map((motivo) => (
            <li key={motivo}>• {motivo}</li>
          ))}
        </ul>
      )}

      {(conferencia.faltaQuantidade > 0 ||
        conferencia.sobraQuantidade > 0 ||
        conferencia.reposicaoQuantidade > 0 ||
        conferencia.creditoFornecedor > 0 ||
        conferencia.atrasoDias > 0) && (
        <div className="flex flex-wrap gap-4 text-xs">
          {conferencia.faltaQuantidade > 0 && <span>Falta: {conferencia.faltaQuantidade} un.</span>}
          {conferencia.sobraQuantidade > 0 && <span>Sobra: {conferencia.sobraQuantidade} un.</span>}
          {conferencia.reposicaoQuantidade > 0 && (
            <span>Reposição: {conferencia.reposicaoQuantidade} un.</span>
          )}
          {conferencia.creditoFornecedor > 0 && (
            <span>Crédito com o fornecedor: {formatCurrency(conferencia.creditoFornecedor)}</span>
          )}
          {conferencia.atrasoDias > 0 && <span>Atraso: {conferencia.atrasoDias} dia(s)</span>}
        </div>
      )}
    </div>
  );
}
