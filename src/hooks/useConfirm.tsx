import { useCallback, useState, type ReactNode } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmText?: string;
  variant?: 'danger' | 'warning' | 'default';
}

interface Pendente {
  opcoes: ConfirmOptions;
  acao: () => void | Promise<void>;
}

/**
 * E-117 - confirmação antes de ação destrutiva. `confirmar(opcoes, acao)` abre
 * o ConfirmDialog; `acao` só roda quando o usuário confirma. Renderize
 * `confirmDialog` uma vez no componente.
 *
 *   const { confirmar, confirmDialog } = useConfirm();
 *   onClick={() => confirmar({ title: 'Excluir modelo?' }, () => del.mutate(id))}
 */
export function useConfirm(): {
  confirmar: (opcoes: ConfirmOptions, acao: () => void | Promise<void>) => void;
  confirmDialog: ReactNode;
} {
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [executando, setExecutando] = useState(false);

  const confirmar = useCallback((opcoes: ConfirmOptions, acao: () => void | Promise<void>) => {
    setPendente({ opcoes, acao });
  }, []);

  const fechar = useCallback(() => {
    if (!executando) setPendente(null);
  }, [executando]);

  const executar = useCallback(async () => {
    if (!pendente) return;
    setExecutando(true);
    try {
      await pendente.acao();
    } finally {
      setExecutando(false);
      setPendente(null);
    }
  }, [pendente]);

  const confirmDialog = (
    <ConfirmDialog
      open={pendente !== null}
      onOpenChange={(aberto) => {
        if (!aberto) fechar();
      }}
      onConfirm={executar}
      title={pendente?.opcoes.title ?? ''}
      description={pendente?.opcoes.description ?? 'Esta ação não pode ser desfeita.'}
      confirmText={pendente?.opcoes.confirmText ?? 'Excluir'}
      variant={pendente?.opcoes.variant ?? 'danger'}
      isLoading={executando}
    />
  );

  return { confirmar, confirmDialog };
}
