import { useCallback } from 'react';
import { useConfirm } from '@/hooks/useConfirm';
import { useEmpresaEmUso } from '@/hooks/useEmpresaEmUso';

/**
 * Confirma a operação dizendo por qual empresa ela sai. Com uma empresa só, executa direto,
 * como antes. Renderize `confirmDialog` uma vez no componente.
 */
export function useConfirmarPorEmpresa(empresaId: string | undefined) {
  const { opcoes, temEscolha } = useEmpresaEmUso();
  const { confirmar, confirmDialog } = useConfirm();
  const empresa = opcoes.find((o) => o.id === empresaId);

  const confirmarPorEmpresa = useCallback(
    (oQue: string, detalhe: string, acao: () => void | Promise<void>) => {
      if (!temEscolha || !empresa) {
        void acao();
        return;
      }
      confirmar(
        {
          title: `${oQue} por ${empresa.nome}?`,
          description: `${detalhe} Empresa: ${empresa.nome}, CNPJ ${empresa.cnpj}.`,
          confirmText: `Sim, por ${empresa.nome}`,
          variant: 'default',
        },
        acao
      );
    },
    [confirmar, empresa, temEscolha]
  );

  return { confirmarPorEmpresa, confirmDialog, empresa: temEscolha ? empresa : undefined };
}
