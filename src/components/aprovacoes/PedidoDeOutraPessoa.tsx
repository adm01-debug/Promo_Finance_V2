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
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/hooks/useAuth';

interface PedidoDeOutraPessoaProps {
  titulo: string;
  detalhe: string;
  pedidoPor: string;
  /** Texto do botão que confirma, da pergunta e do que acontece depois. */
  acao: string;
  pergunta: string;
  explicacao: string;
  sim: string;
  ocupado: boolean;
  onDecidir: (confirmar: boolean, motivo?: string) => void;
}

/** Um pedido que só outra pessoa confirma. Quem pediu só pode desistir. */
export function PedidoDeOutraPessoa(p: PedidoDeOutraPessoaProps) {
  const { user } = useAuth();
  const [confirmando, setConfirmando] = useState(false);
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState('');

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <p className="font-medium">{p.titulo}</p>
      <p className="text-sm text-muted-foreground">{p.detalhe}</p>
      {user?.id === p.pedidoPor ? (
        <Button size="sm" variant="outline" disabled={p.ocupado} onClick={() => p.onDecidir(false)}>
          Cancelar meu pedido
        </Button>
      ) : recusando ? (
        <div className="flex gap-2">
          <Input
            aria-label="Motivo da recusa"
            placeholder="Motivo da recusa"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <Button
            size="sm"
            disabled={motivo.trim().length < 5 || p.ocupado}
            onClick={() => p.onDecidir(false, motivo.trim())}
          >
            Recusar
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" disabled={p.ocupado} onClick={() => setConfirmando(true)}>
            {p.acao}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRecusando(true)}>
            Recusar
          </Button>
        </div>
      )}

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{p.pergunta}</AlertDialogTitle>
            <AlertDialogDescription>{p.explicacao}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => p.onDecidir(true)}>{p.sim}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
