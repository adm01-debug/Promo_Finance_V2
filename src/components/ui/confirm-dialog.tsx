import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AlertTriangle, Info, CheckCircle, XCircle, Loader2, X } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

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

  const cancelRef = useRef<HTMLButtonElement>(null);

  if (!isOpen) return null;

  // Diálogo do Radix, e não um elemento solto: a confirmação costuma abrir por cima de outro
  // diálogo, e só quem está na mesma pilha recebe clique, foco e Esc.
  return (
    <DialogPrimitive.Root open onOpenChange={(aberto) => !aberto && handleClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          onEscapeKeyDown={(e) => isLoading && e.preventDefault()}
          onInteractOutside={(e) => isLoading && e.preventDefault()}
          // Foco na ação menos destrutiva, padrão WAI-ARIA de confirmação.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelRef.current?.focus();
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-card shadow-xl animate-in fade-in-0 zoom-in-95"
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
                <DialogPrimitive.Title asChild>
                  <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                </DialogPrimitive.Title>
                {description && (
                  <DialogPrimitive.Description className="mt-2 text-sm text-muted-foreground">
                    {description}
                  </DialogPrimitive.Description>
                )}
                {children && <div className="mt-4">{children}</div>}
                {confirmationText !== undefined && (
                  <div className="mt-4 space-y-1">
                    <label htmlFor={inputId} className="text-sm text-foreground">
                      Digite <strong className="font-mono">{confirmationText}</strong> para
                      confirmar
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
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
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
