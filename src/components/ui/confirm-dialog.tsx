import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Info, CheckCircle, XCircle, Loader2, X } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';
import { isTopOpenDialog, registerOwnedEscapeHandler } from '@/lib/unsaved-guard';

interface ConfirmDialogProps {
  // Support both naming conventions
  isOpen?: boolean;
  open?: boolean;
  onClose?: () => void;
  onOpenChange?: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmLabel?: string;
  children?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger' | 'warning' | 'success' | 'info';
  isLoading?: boolean;
  icon?: ReactNode;
  /**
   * Confirmação por digitação (ação irreversível): o botão de confirmar só
   * habilita quando o usuário digita exatamente este texto.
   */
  confirmationText?: string;
}

const variantConfig = {
  default: {
    icon: <Info className="w-6 h-6" />,
    iconBg: 'bg-primary/10 text-primary',
    button: 'primary' as const,
  },
  danger: {
    icon: <XCircle className="w-6 h-6" />,
    iconBg: 'bg-destructive/10 text-destructive',
    button: 'destructive' as const,
  },
  warning: {
    icon: <AlertTriangle className="w-6 h-6" />,
    iconBg: 'bg-warning/10 text-warning',
    button: 'warning' as const,
  },
  success: {
    icon: <CheckCircle className="w-6 h-6" />,
    iconBg: 'bg-success/10 text-success',
    button: 'success' as const,
  },
  info: {
    icon: <Info className="w-6 h-6" />,
    iconBg: 'bg-primary/10 text-primary',
    button: 'primary' as const,
  },
};

export function ConfirmDialog({
  isOpen: isOpenProp,
  open,
  onClose,
  onOpenChange,
  onConfirm,
  title,
  description,
  children,
  confirmText,
  confirmLabel,
  cancelText,
  cancelLabel,
  variant = 'default',
  isLoading = false,
  icon,
  confirmationText,
}: ConfirmDialogProps) {
  const isOpen = open ?? isOpenProp ?? false;
  const [digitado, setDigitado] = useState('');
  const inputId = useId();
  // Cada abertura começa sem o texto digitado da vez anterior.
  useEffect(() => {
    if (!isOpen) setDigitado('');
  }, [isOpen]);
  const aguardandoDigitacao =
    confirmationText !== undefined && digitado.trim() !== confirmationText;
  const handleClose = () => {
    onClose?.();
    onOpenChange?.(false);
  };
  const resolvedConfirmText = confirmText ?? confirmLabel ?? 'Confirmar';
  const resolvedCancelText = cancelText ?? cancelLabel ?? 'Cancelar';
  // isOpen is now resolved above

  const config = variantConfig[variant];

  const handleConfirm = async () => {
    await onConfirm();
  };

  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  // Foco: ao abrir vai para Cancelar (ação menos destrutiva, padrão WAI-ARIA
  // de confirmação), Tab fica contido no diálogo e, ao fechar, volta para o
  // elemento que abriu. Sem isso o foco ficava no botão atrás do overlay e
  // Tab seguia percorrendo a página com o modal aberto.
  useEffect(() => {
    if (!isOpen) return;
    const anterior = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const el = dialogRef.current;
    const onTab = (e: KeyboardEvent) => {
      // Só o diálogo do topo contém o Tab: com outro modal aberto por cima
      // (ex.: paleta via Ctrl+K), a navegação é dele, não desta confirmação.
      if (e.key !== 'Tab' || !el || !isTopOpenDialog(el)) return;
      const focaveis = Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focaveis.length === 0) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const ativo = document.activeElement;
      if (e.shiftKey && (ativo === primeiro || !el.contains(ativo))) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (ativo === ultimo || !el.contains(ativo))) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener('keydown', onTab);
    return () => {
      document.removeEventListener('keydown', onTab);
      if (anterior && document.contains(anterior)) anterior.focus();
    };
  }, [isOpen]);

  // Escape roteado pelo ModalHistoryManager chama este handler direto
  // (registrado para o elemento) (só ele fecha, nunca um dialog de baixo); o listener no
  // documento cobre o caso do gerenciador ausente (ex.: testes).
  useEffect(() => {
    if (!isOpen) return;
    const el = dialogRef.current;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isLoading) return;
      // Só o dialog do topo fecha: um Escape chegando ao documento (topo
      // Radix ou gerenciador ausente) não pode fechar os de baixo junto.
      // A ordem de abertura decide — o DOM mente com o portal Radix.
      if (!el || !isTopOpenDialog(el)) return;
      handleClose();
    };
    const offOwned = el ? registerOwnedEscapeHandler(el, onKeyDown) : undefined;
    document.addEventListener('keydown', onKeyDown);
    return () => {
      offOwned?.();
      document.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isLoading]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      {/* Só ponteiro: pelo teclado o diálogo fecha com Esc. */}
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" onClick={handleClose} />

      {/* Dialog */}
      <div
        ref={dialogRef}
        role="dialog"
        data-state="open"
        data-escape-owned
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative bg-card rounded-lg shadow-xl w-full max-w-md mx-4 animate-in fade-in-0 zoom-in-95"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Content */}
        <div className="p-6">
          <div className="flex items-start gap-4">
            {/* Icon */}
            <div className={cn('p-3 rounded-full', config.iconBg)}>{icon || config.icon}</div>

            {/* Text */}
            <div className="flex-1 pt-1">
              <h3 id={titleId} className="text-lg font-semibold text-foreground">
                {title}
              </h3>
              {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
              {children && <div className="mt-4">{children}</div>}
              {confirmationText !== undefined && (
                <div className="mt-4 space-y-1">
                  <label htmlFor={inputId} className="text-sm text-foreground">
                    Digite <strong className="font-mono">{confirmationText}</strong> para confirmar
                  </label>
                  <input
                    id={inputId}
                    value={digitado}
                    onChange={(e) => setDigitado(e.target.value)}
                    autoComplete="off"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-muted/50 rounded-b-lg">
          <Button ref={cancelRef} variant="outline" onClick={handleClose} disabled={isLoading}>
            {resolvedCancelText}
          </Button>
          <Button
            variant={
              variant === 'danger'
                ? 'destructive'
                : variant === 'warning'
                  ? 'warning'
                  : variant === 'success'
                    ? 'success'
                    : 'default'
            }
            onClick={handleConfirm}
            disabled={isLoading || aguardandoDigitacao}
          >
            {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {resolvedConfirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Convenience components for common use cases
export function DeleteConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  itemName = 'item',
  isLoading,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  itemName?: string;
  isLoading?: boolean;
}) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title={`Excluir ${itemName}`}
      description={`Tem certeza que deseja excluir este ${itemName}? Esta ação não pode ser desfeita.`}
      confirmText="Excluir"
      variant="danger"
      isLoading={isLoading}
    />
  );
}

export function BulkDeleteConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  count,
  itemName = 'itens',
  isLoading,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  count: number;
  itemName?: string;
  isLoading?: boolean;
}) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title={`Excluir ${count} ${itemName}`}
      description={`Tem certeza que deseja excluir ${count} ${itemName}? Esta ação não pode ser desfeita.`}
      confirmText={`Excluir ${count} ${itemName}`}
      variant="danger"
      isLoading={isLoading}
    />
  );
}

export function LogoutConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  isLoading?: boolean;
}) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Sair da conta"
      description="Tem certeza que deseja sair? Você precisará fazer login novamente para acessar o sistema."
      confirmText="Sair"
      variant="warning"
      isLoading={isLoading}
    />
  );
}

export default ConfirmDialog;
