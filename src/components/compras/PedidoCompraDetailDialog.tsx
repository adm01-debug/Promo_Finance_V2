import { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/formatters';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useAuth } from '@/hooks/useAuth';
import { ConferenciaRecebimento } from '@/components/compras/ConferenciaRecebimento';
import type { ConferenciaPedido } from '@/lib/compras/conferencia-pedido';

type PedidoCompraComItens = Tables<'pedidos_compra'> & {
  fornecedores: Pick<Tables<'fornecedores'>, 'nome_fantasia' | 'razao_social'> | null;
  itens_pedido_compra: Array<
    Pick<
      Tables<'itens_pedido_compra'>,
      'id' | 'descricao' | 'quantidade' | 'valor_unitario' | 'valor_total'
    >
  >;
};

interface PedidoCompraDetailDialogProps {
  pedido: PedidoCompraComItens | null;
  onOpenChange: (open: boolean) => void;
}

const STATUS_LABEL: Record<string, string> = {
  pendente_aprovacao: 'Pendente',
  aprovado: 'Aprovado',
  recebido: 'Recebido',
  cancelado: 'Cancelado',
};

export function PedidoCompraDetailDialog({ pedido, onOpenChange }: PedidoCompraDetailDialogProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [updating, setUpdating] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const [conferencia, setConferencia] = useState<ConferenciaPedido | null>(null);
  const ehProprioSolicitante = !!pedido && pedido.user_id === user?.id;

  const itensConferencia = useMemo(
    () =>
      (pedido?.itens_pedido_compra ?? []).map((item) => ({
        id: item.id,
        descricao: item.descricao,
        quantidade: Number(item.quantidade),
        valorUnitario: Number(item.valor_unitario),
        valorTotal: Number(item.valor_total),
      })),
    [pedido]
  );

  async function atualizarStatus(novoStatus: string) {
    if (!pedido) return;
    setUpdating(true);
    try {
      const { error } = await supabase
        .from('pedidos_compra')
        .update({ status: novoStatus })
        .eq('id', pedido.id);
      if (error) throw error;
      toast.success(`Pedido atualizado para "${STATUS_LABEL[novoStatus] ?? novoStatus}".`);
      queryClient.invalidateQueries({ queryKey: ['pedidos-compra'] });
      onOpenChange(false);
    } catch (error: unknown) {
      toast.error(
        'Erro ao atualizar pedido: ' + (error instanceof Error ? error.message : String(error))
      );
    } finally {
      setUpdating(false);
      setConferindo(false);
    }
  }

  return (
    <Dialog open={!!pedido} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="max-w-2xl bg-background/95 backdrop-blur-xl border-line-2 max-h-[90vh] overflow-y-auto"
      >
        {pedido && (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-3">
                Pedido #{pedido.id.slice(0, 8)}
                <Badge variant="outline">{STATUS_LABEL[pedido.status] ?? pedido.status}</Badge>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-[10px] uppercase font-bold text-muted-foreground">
                    Fornecedor
                  </div>
                  <div className="font-medium">
                    {pedido.fornecedores?.nome_fantasia ??
                      pedido.fornecedores?.razao_social ??
                      'Não informado'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase font-bold text-muted-foreground">
                    Data de emissão
                  </div>
                  <div className="font-medium">
                    {pedido.data_emissao
                      ? format(parseISO(pedido.data_emissao), 'dd/MM/yyyy', { locale: ptBR })
                      : 'Sem data'}
                  </div>
                </div>
              </div>

              {pedido.observacoes && (
                <div>
                  <div className="text-[10px] uppercase font-bold text-muted-foreground">
                    Observações
                  </div>
                  <div className="text-sm">{pedido.observacoes}</div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[10px] uppercase font-bold text-muted-foreground">Itens</div>
                {pedido.itens_pedido_compra.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-card/5 rounded-xl border border-line-2 text-sm"
                  >
                    <span>{item.descricao}</span>
                    <span className="text-muted-foreground">
                      {item.quantidade} × {formatCurrency(Number(item.valor_unitario))}
                    </span>
                    <span className="font-bold">{formatCurrency(Number(item.valor_total))}</span>
                  </div>
                ))}
              </div>

              {conferindo && (
                <div className="space-y-3 border-t border-line-2 pt-4">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground">
                    Conferência pedido × recebimento × nota (DD-136)
                  </div>
                  <ConferenciaRecebimento
                    itens={itensConferencia}
                    dataPrevista={pedido.previsao_entrega}
                    onResultado={setConferencia}
                  />
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-line-2">
                <span className="text-sm font-black uppercase tracking-widest text-muted-foreground">
                  Total
                </span>
                <span className="text-xl font-black text-primary">
                  {formatCurrency(Number(pedido.valor_total))}
                </span>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Fechar
              </Button>
              {pedido.status === 'pendente_aprovacao' && (
                <>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={updating}
                    onClick={() => atualizarStatus('cancelado')}
                  >
                    Cancelar Pedido
                  </Button>
                  <Button
                    type="button"
                    className="bg-primary font-black"
                    disabled={updating || ehProprioSolicitante}
                    title={
                      ehProprioSolicitante
                        ? 'Quem solicitou o pedido não pode aprovar o próprio pedido'
                        : undefined
                    }
                    onClick={() => atualizarStatus('aprovado')}
                  >
                    Aprovar
                  </Button>
                </>
              )}
              {pedido.status === 'aprovado' && !conferindo && (
                <>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={updating}
                    onClick={() => atualizarStatus('cancelado')}
                  >
                    Cancelar Pedido
                  </Button>
                  <Button
                    type="button"
                    className="bg-primary font-black"
                    disabled={updating}
                    onClick={() => setConferindo(true)}
                  >
                    Marcar como Recebido
                  </Button>
                </>
              )}
              {pedido.status === 'aprovado' && conferindo && (
                <>
                  <Button type="button" variant="ghost" onClick={() => setConferindo(false)}>
                    Voltar
                  </Button>
                  <Button
                    type="button"
                    className="bg-primary font-black"
                    disabled={updating || !conferencia}
                    onClick={() => atualizarStatus('recebido')}
                  >
                    {conferencia &&
                    (conferencia.resultado === 'aprovado' ||
                      conferencia.resultado === 'falta' ||
                      conferencia.resultado === 'sobra')
                      ? 'Confirmar recebimento'
                      : 'Confirmar com revisão pendente'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
