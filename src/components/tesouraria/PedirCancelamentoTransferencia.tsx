import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { usePedirCancelamento } from '@/hooks/useCancelarTransferencia';

/** Pede o cancelamento com o motivo. Quem confirma é outra pessoa, em Aprovações. */
export function PedirCancelamentoTransferencia({ id, rotulo }: { id: string; rotulo: string }) {
  const pedir = usePedirCancelamento();
  const [motivo, setMotivo] = useState('');
  return (
    <AlertDialog onOpenChange={() => setMotivo('')}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" disabled={pedir.isPending}>
          Pedir cancelamento
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Pedir o cancelamento da transferência?</AlertDialogTitle>
          <AlertDialogDescription>
            {rotulo}. Outra pessoa precisa confirmar. Até lá, o saldo das contas não muda.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          aria-label="Motivo do cancelamento"
          placeholder="Por que cancelar?"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction
            disabled={motivo.trim().length < 5}
            onClick={() => pedir.mutate({ transferenciaId: id, motivo: motivo.trim() })}
          >
            Enviar pedido
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
