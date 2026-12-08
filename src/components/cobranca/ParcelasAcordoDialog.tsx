import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, HandCoins, Loader2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAcordosParcelamento } from '@/hooks/useAcordosParcelamento';
import type { AcordoParcelamento, ParcelaAcordo } from '@/hooks/useAcordosParcelamento.types';
import { formatCurrency, formatDate, todayISOLocal } from '@/lib/formatters';
import { cn } from '@/lib/utils';

interface Props {
  acordo: AcordoParcelamento | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_LABEL: Record<ParcelaAcordo['status'], string> = {
  pendente: 'Pendente',
  pago: 'Pago',
  vencido: 'Vencido',
  cancelado: 'Cancelado',
};

const STATUS_BADGE: Record<ParcelaAcordo['status'], string> = {
  pendente: 'border-warning/20 bg-warning/10 text-warning',
  pago: 'border-success/20 bg-success/10 text-success',
  vencido: 'border-destructive/20 bg-destructive/10 text-destructive',
  cancelado: 'border-line bg-muted/30 text-muted-foreground',
};

export function ParcelasAcordoDialog({ acordo, open, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const {
    buscarParcelas,
    registrarPagamento,
    cancelarAcordo,
    isRegistrandoPagamento,
    isCancelando,
  } = useAcordosParcelamento();
  const [parcelaAlvo, setParcelaAlvo] = useState<ParcelaAcordo | null>(null);
  const [valorPago, setValorPago] = useState('');
  const [cancelarAberto, setCancelarAberto] = useState(false);

  const { data: parcelas = [], isLoading } = useQuery({
    queryKey: ['parcelas-acordo', acordo?.id],
    queryFn: () => buscarParcelas(acordo!.id),
    enabled: !!acordo?.id && open,
  });

  const invalidarParcelas = () => {
    void queryClient.invalidateQueries({ queryKey: ['acordos-parcelamento'] });
    void queryClient.invalidateQueries({ queryKey: ['acordos-conta-receber'] });
  };

  const abrirPagamento = (parcela: ParcelaAcordo) => {
    setParcelaAlvo(parcela);
    // Pagamento parcial não é suportado pela mutation (marca 'pago' por inteiro).
    setValorPago(parcela.valor.toFixed(2));
  };

  const confirmarPagamento = () => {
    if (!parcelaAlvo) return;
    registrarPagamento({
      parcelaId: parcelaAlvo.id,
      valorPago: Number(valorPago),
      dataPagamento: todayISOLocal(),
    });
    // Fechar depois da mutation: o ConfirmDialog desmonta o conteúdo quando
    // some, e o clique ficaria sem o alvo ainda na fila do React.
    setTimeout(() => {
      setParcelaAlvo(null);
      invalidarParcelas();
    }, 0);
  };

  const confirmarCancelamento = () => {
    if (!acordo) return;
    cancelarAcordo(acordo.id);
    setTimeout(() => {
      setCancelarAberto(false);
      onOpenChange(false);
      invalidarParcelas();
    }, 0);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HandCoins className="h-5 w-5 text-primary" />
              Parcelas do acordo {acordo?.numero_acordo ?? ''}
            </DialogTitle>
            <DialogDescription>
              {acordo
                ? `${acordo.numero_parcelas}x · ${formatCurrency(acordo.valor_total_acordo)} · 1º vencimento em ${formatDate(acordo.data_primeiro_vencimento)}`
                : 'Selecione um acordo para ver as parcelas.'}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh]">
            {isLoading ? (
              <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando parcelas…
              </div>
            ) : parcelas.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Este acordo ainda não tem parcelas geradas.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">#</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Pago em</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parcelas.map((parcela) => {
                    const podePagar = parcela.status === 'pendente' || parcela.status === 'vencido';
                    return (
                      <TableRow key={parcela.id}>
                        <TableCell className="font-black">{parcela.numero_parcela}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(parcela.data_vencimento)}
                        </TableCell>
                        <TableCell className="font-bold">{formatCurrency(parcela.valor)}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn('text-[10px] font-black', STATUS_BADGE[parcela.status])}
                          >
                            {STATUS_LABEL[parcela.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {parcela.data_pagamento
                            ? `${formatDate(parcela.data_pagamento)} · ${formatCurrency(parcela.valor_pago)}`
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          {podePagar ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-2 text-xs font-bold"
                              disabled={isRegistrandoPagamento}
                              onClick={() => abrirPagamento(parcela)}
                            >
                              <CalendarDays className="h-3.5 w-3.5" />
                              Registrar pagamento
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </ScrollArea>

          <div className="flex justify-end gap-2 pt-2">
            {acordo?.status === 'ativo' && (
              <Button
                variant="destructive"
                className="gap-2"
                disabled={isCancelando}
                onClick={() => setCancelarAberto(true)}
              >
                {isCancelando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Cancelar acordo
              </Button>
            )}
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!parcelaAlvo}
        onOpenChange={(o) => !o && setParcelaAlvo(null)}
        title={`Registrar pagamento da parcela ${parcelaAlvo?.numero_parcela ?? ''}`}
        description="A parcela será marcada como paga e o valor será rateado entre as contas do acordo."
        confirmText="Registrar"
        variant="warning"
        isLoading={isRegistrandoPagamento}
        onConfirm={confirmarPagamento}
      >
        <div className="space-y-2">
          <Label htmlFor="valor-pago">Valor pago</Label>
          <Input
            id="valor-pago"
            type="number"
            step="0.01"
            min="0"
            value={valorPago}
            readOnly
            disabled
            className="font-bold"
          />
          <p className="text-xs text-muted-foreground">
            Pagamento parcial não é suportado: a parcela é quitada pelo valor cheio.
          </p>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={cancelarAberto}
        onOpenChange={setCancelarAberto}
        title="Cancelar acordo"
        description="As parcelas pendentes serão canceladas e as contas voltam a ser cobradas pela régua automática. Não há como desfazer."
        confirmText="Cancelar acordo"
        variant="danger"
        isLoading={isCancelando}
        onConfirm={confirmarCancelamento}
      />
    </>
  );
}
