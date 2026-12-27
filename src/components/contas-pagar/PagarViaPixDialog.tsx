// DIALOG: Pagar via PIX (RB-228) — transfere para a chave PIX ja cadastrada e validada do fornecedor,
// via reservar_pix_fornecedor (trava/alcada) + asaas-proxy (acao transferir_pix).

import { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Loader2, Zap } from 'lucide-react';
import { useAsaas } from '@/hooks/useAsaas';
import { EdgeFunctionError } from '@/lib/edge-function-error';
import { formatCurrency } from '@/lib/formatters';
import { toast } from 'sonner';
import type { ContaPagarType } from '@/hooks/useContasPagarLogic.types';

interface Props {
  conta: ContaPagarType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PagarViaPixDialog({ conta, open, onOpenChange }: Props) {
  const { transferirPix } = useAsaas(conta?.empresa_id ?? undefined);
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [duplicidadeOpen, setDuplicidadeOpen] = useState(false);
  // Chave de idempotencia da INTENCAO de pagamento: gerada ao confirmar e
  // reusada em toda retentativa, inclusive no reenvio apos confirmar
  // duplicidade (mesmo padrao do TransferenciaPixDialog).
  const idempotencyKeyRef = useRef<string | null>(null);

  const saldoRestante = conta ? conta.valor - (conta.valor_pago || 0) : 0;

  useEffect(() => {
    if (conta && open) {
      setValor(String(saldoRestante));
      setDescricao('');
      idempotencyKeyRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conta?.id, open]);

  if (!conta) return null;

  const enviar = async (confirmarDuplicado: boolean) => {
    if (!conta.empresa_id) {
      toast.error('Empresa não identificada');
      return;
    }
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `pix_fornecedor_${conta.id}_${crypto.randomUUID()}`;
    }
    try {
      await transferirPix.mutateAsync({
        empresa_id: conta.empresa_id,
        conta_pagar_id: conta.id,
        valor: parseFloat(valor),
        idempotency_key: idempotencyKeyRef.current,
        descricao: descricao || undefined,
        confirmar_duplicado: confirmarDuplicado,
      });
      idempotencyKeyRef.current = null;
      setDuplicidadeOpen(false);
      onOpenChange(false);
    } catch (err) {
      // 409 também é a resposta de empresa sem conta Asaas: só a duplicidade pede confirmação.
      if (
        err instanceof EdgeFunctionError &&
        (err.body as { motivo?: string } | null)?.motivo === 'possivel_duplicidade'
      ) {
        setDuplicidadeOpen(true);
        return;
      }
      // Demais erros ja sao toastados pelo onError de transferirPix (handleEdgeError).
    }
  };

  const handleConfirmar = () => {
    const valorNum = parseFloat(valor);
    if (isNaN(valorNum) || valorNum <= 0) {
      toast.error('Informe um valor válido');
      return;
    }
    if (valorNum > saldoRestante) {
      toast.error(
        `O valor não pode ser maior que o saldo restante (${formatCurrency(saldoRestante)})`
      );
      return;
    }
    enviar(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" /> Pagar via PIX
            </DialogTitle>
            <DialogDescription>
              Transfere para a chave PIX cadastrada de {conta.fornecedor_nome}. Saldo restante:{' '}
              {formatCurrency(saldoRestante)}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>Valor (R$) *</Label>
              <Input
                aria-label="Valor (R$)"
                type="number"
                step="0.01"
                min="0.01"
                max={saldoRestante}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                aria-label="Descrição"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Descrição do pagamento (opcional)"
                rows={2}
              />
            </div>
            <Button
              className="w-full"
              onClick={handleConfirmar}
              disabled={transferirPix.isPending || !valor}
            >
              {transferirPix.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Enviando...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 mr-2" /> Pagar via PIX
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        isOpen={duplicidadeOpen}
        onClose={() => setDuplicidadeOpen(false)}
        title="Possível pagamento duplicado"
        message={`Já existe um pagamento para ${conta.fornecedor_nome} com o mesmo valor hoje. Confirma o envio mesmo assim?`}
        type="danger"
        confirmText="Sim, confirmar"
        onConfirm={() => enviar(true)}
        isLoading={transferirPix.isPending}
      />
    </>
  );
}
