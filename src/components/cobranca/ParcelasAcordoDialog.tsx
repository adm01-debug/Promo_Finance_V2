import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAcordosParcelamento } from '@/hooks/useAcordosParcelamento';
import type { AcordoParcelamento, ParcelaAcordo } from '@/hooks/useAcordosParcelamento.types';
import { formatCurrency, formatDate, todayISOLocal } from '@/lib/formatters';

interface Props {
  acordo: AcordoParcelamento | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const statusLabel: Record<ParcelaAcordo['status'], string> = {
  pendente: 'Pendente',
  pago: 'Pago',
  vencido: 'Vencido',
  cancelado: 'Cancelado',
};

const statusVariant: Record<
  ParcelaAcordo['status'],
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  pendente: 'secondary',
  pago: 'default',
  vencido: 'destructive',
  cancelado: 'outline',
};

/**
 * Etapas 149-151: as parcelas do acordo eram lidas por `buscarParcelas`, mas
 * nenhum componente do sistema exibia o acordo depois de criado — quitar uma
 * parcela ou desfazer um acordo criado por engano não tinha caminho na tela.
 * A regra de negócio (rateio, aborto por conflito, devolução das contas à
 * régua) já vive no hook e não é duplicada aqui.
 */
export function ParcelasAcordoDialog({ acordo, open, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const {
    buscarParcelas,
    registrarPagamento,
    cancelarAcordo,
    isRegistrandoPagamento,
    isCancelandoAcordo,
  } = useAcordosParcelamento();

  const [parcelaParaPagar, setParcelaParaPagar] = useState<ParcelaAcordo | null>(null);
  const [dataPagamento, setDataPagamento] = useState<string>(() => todayISOLocal());
  const [cancelarConfirm, setCancelarConfirm] = useState(false);

  const { data: parcelas = [], isLoading } = useQuery({
    queryKey: ['parcelas-acordo', acordo?.id],
    queryFn: () => buscarParcelas(acordo!.id),
    enabled: open && !!acordo?.id,
  });

  const resumo = useMemo(() => {
    const pagas = parcelas.filter((p) => p.status === 'pago');
    const pendentes = parcelas.filter((p) => p.status === 'pendente' || p.status === 'vencido');
    return {
      pagas: pagas.length,
      pendentes: pendentes.length,
      valorPago: pagas.reduce((soma, p) => soma + (p.valor_pago ?? p.valor), 0),
    };
  }, [parcelas]);

  const abrirPagamento = (parcela: ParcelaAcordo) => {
    setParcelaParaPagar(parcela);
    setDataPagamento(todayISOLocal());
  };

  const confirmarPagamento = () => {
    if (!parcelaParaPagar) return;
    registrarPagamento(
      {
        parcelaId: parcelaParaPagar.id,
        // Etapa 150: a mutation grava status 'pago' fixo; aceitar valor menor
        // quitaria a parcela por inteiro e ratearia menos nas contas. O valor
        // fica travado até existir pagamento parcial de verdade.
        valorPago: parcelaParaPagar.valor,
        dataPagamento,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['parcelas-acordo', acordo?.id] });
          setParcelaParaPagar(null);
        },
      }
    );
  };

  const confirmarCancelamento = () => {
    if (!acordo) return;
    cancelarAcordo(acordo.id, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['parcelas-acordo', acordo.id] });
        // O onSuccess do hook invalida só ['acordos-parcelamento']; o drawer do
        // recebível lê a lista de acordos por conta em outra chave.
        queryClient.invalidateQueries({ queryKey: ['acordos-conta-receber'] });
        setCancelarConfirm(false);
        onOpenChange(false);
      },
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Parcelas do acordo {acordo?.numero_acordo}</DialogTitle>
            <DialogDescription>
              {acordo?.cliente_nome} · {formatCurrency(acordo?.valor_total_acordo ?? 0)} em{' '}
              {acordo?.numero_parcelas ?? 0}x
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : parcelas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Este acordo não tem parcelas registradas.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>{resumo.pagas} paga(s)</span>
                <span>·</span>
                <span>{resumo.pendentes} em aberto</span>
                <span>·</span>
                <span>{formatCurrency(resumo.valorPago)} recebido</span>
              </div>

              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {parcelas.map((parcela) => {
                  const podePagar = parcela.status === 'pendente' || parcela.status === 'vencido';
                  return (
                    <div
                      key={parcela.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          Parcela {parcela.numero_parcela} · {formatCurrency(parcela.valor)}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarDays className="h-3 w-3" /> Vence em{' '}
                          {formatDate(parcela.data_vencimento)}
                          {parcela.data_pagamento && (
                            <> · pago em {formatDate(parcela.data_pagamento)}</>
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant={statusVariant[parcela.status]}>
                          {statusLabel[parcela.status]}
                        </Badge>
                        {podePagar && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => abrirPagamento(parcela)}
                            disabled={isRegistrandoPagamento}
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Registrar pagamento
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="flex justify-between pt-2">
            {acordo?.status === 'ativo' ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setCancelarConfirm(true)}
                disabled={isCancelandoAcordo}
              >
                <XCircle className="mr-1 h-4 w-4" /> Cancelar acordo
              </Button>
            ) : (
              <span />
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!parcelaParaPagar}
        onOpenChange={(aberto) => !aberto && setParcelaParaPagar(null)}
        title={`Registrar pagamento da parcela ${parcelaParaPagar?.numero_parcela ?? ''}`}
        description="O valor é distribuído entre as contas do acordo e a parcela passa a quitada. Esta ação é registrada na auditoria."
        confirmText="Registrar pagamento"
        variant="warning"
        isLoading={isRegistrandoPagamento}
        onConfirm={confirmarPagamento}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="valor-pagamento">Valor pago</Label>
            <Input
              id="valor-pagamento"
              value={formatCurrency(parcelaParaPagar?.valor ?? 0)}
              readOnly
              disabled
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="data-pagamento">Data do pagamento</Label>
            <Input
              id="data-pagamento"
              type="date"
              value={dataPagamento}
              onChange={(e) => setDataPagamento(e.target.value)}
            />
          </div>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={cancelarConfirm}
        onOpenChange={setCancelarConfirm}
        title="Cancelar este acordo?"
        description="As parcelas pendentes serão canceladas e as contas voltam a ser cobradas pela régua automática. Não há como desfazer."
        confirmText="Cancelar acordo"
        variant="danger"
        isLoading={isCancelandoAcordo}
        onConfirm={confirmarCancelamento}
      />
    </>
  );
}
