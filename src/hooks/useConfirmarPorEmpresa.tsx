import { useCallback, useState } from 'react';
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
import { useEmpresaEmUso } from '@/hooks/useEmpresaEmUso';

interface Pedido {
  titulo: string;
  detalhe: string;
  acao: () => void | Promise<void>;
}

/**
 * Confirma a operação dizendo por qual empresa ela sai. Com uma empresa só, executa direto,
 * como antes. Renderize `confirmDialog` uma vez no componente.
 *
 * Usa AlertDialog, e não o ConfirmDialog: a confirmação abre por cima de outro diálogo, e só
 * o que vai para o portal recebe clique enquanto o de baixo está aberto.
 */
export function useConfirmarPorEmpresa(empresaId: string | undefined) {
  const { opcoes, temEscolha } = useEmpresaEmUso();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const empresa = temEscolha ? opcoes.find((o) => o.id === empresaId) : undefined;

  const confirmarPorEmpresa = useCallback(
    (oQue: string, detalhe: string, acao: Pedido['acao']) => {
      if (!empresa) {
        void acao();
        return;
      }
      setPedido({ titulo: `${oQue} por ${empresa.nome}?`, detalhe, acao });
    },
    [empresa]
  );

  const confirmDialog = (
    <AlertDialog open={pedido !== null} onOpenChange={(aberto) => !aberto && setPedido(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{pedido?.titulo}</AlertDialogTitle>
          <AlertDialogDescription>
            {pedido?.detalhe} Empresa: {empresa?.nome}, CNPJ {empresa?.cnpj}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction onClick={() => void pedido?.acao()}>
            Sim, por {empresa?.nome}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirmarPorEmpresa, confirmDialog };
}
