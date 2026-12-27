import { useState, ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';
import { AlertTriangle, Trash2, CheckCircle, Info, HelpCircle, X } from 'lucide-react';
import { Button } from './button';
import { useDevolveFoco } from './use-devolve-foco';

// Types

export type ConfirmationType = 'danger' | 'warning' | 'success' | 'info' | 'question';

type ButtonVariant =
  | 'default'
  | 'destructive'
  | 'ghost'
  | 'link'
  | 'outline'
  | 'premium'
  | 'secondary'
  | 'success'
  | 'warning';

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string | ReactNode;
  type?: ConfirmationType;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
  icon?: ReactNode;
  className?: string;
}

// Icon and style configurations

const typeConfig: Record<
  ConfirmationType,
  {
    icon: typeof AlertTriangle;
    iconBg: string;
    iconColor: string;
    confirmVariant: ButtonVariant;
  }
> = {
  danger: {
    icon: Trash2,
    iconBg: 'bg-destructive/10',
    iconColor: 'text-destructive',
    confirmVariant: 'destructive',
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-warning/10',
    iconColor: 'text-warning',
    confirmVariant: 'warning',
  },
  success: {
    icon: CheckCircle,
    iconBg: 'bg-success/10',
    iconColor: 'text-success',
    confirmVariant: 'success',
  },
  info: {
    icon: Info,
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary',
    confirmVariant: 'default',
  },
  question: {
    icon: HelpCircle,
    iconBg: 'bg-accent',
    iconColor: 'text-accent-foreground',
    confirmVariant: 'default',
  },
};

// Confirmation Dialog Component

export function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  type = 'question',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  isLoading = false,
  icon,
  className,
}: ConfirmationDialogProps) {
  const [loading, setLoading] = useState(false);
  const foco = useDevolveFoco();
  const config = typeConfig[type];
  const Icon = config.icon;

  const handleConfirm = async () => {
    try {
      setLoading(true);
      await onConfirm();
      onClose();
    } catch (error) {
      console.error('Confirmation action failed:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const isProcessing = loading || isLoading;

  // Diálogo do Radix: a confirmação abre por cima de outro diálogo, e só quem está na mesma
  // pilha recebe clique, foco e Esc.
  return (
    <DialogPrimitive.Root open onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <DialogPrimitive.Content
          {...foco}
          onEscapeKeyDown={(e) => isProcessing && e.preventDefault()}
          onInteractOutside={(e) => isProcessing && e.preventDefault()}
          className={cn(
            'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50',
            'w-full max-w-md p-6 bg-card rounded-lg shadow-xl',
            className
          )}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            disabled={isProcessing}
            className={cn(
              'absolute top-4 right-4 text-muted-foreground hover:text-foreground',
              'transition-colors',
              isProcessing && 'opacity-50 cursor-not-allowed'
            )}
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Icon */}
          <div className="flex justify-center mb-4">
            <div
              className={cn(
                'flex items-center justify-center w-12 h-12 rounded-full',
                config.iconBg
              )}
            >
              {icon || <Icon className={cn('h-6 w-6', config.iconColor)} />}
            </div>
          </div>

          {/* Content */}
          <div className="text-center">
            <DialogPrimitive.Title asChild>
              <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
            </DialogPrimitive.Title>
            <DialogPrimitive.Description asChild>
              <div className="text-sm text-muted-foreground">{message}</div>
            </DialogPrimitive.Description>
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-6">
            <Button variant="outline" onClick={onClose} disabled={isProcessing} className="flex-1">
              {cancelText}
            </Button>
            <Button
              variant={config.confirmVariant}
              onClick={handleConfirm}
              disabled={isProcessing}
              className="flex-1"
            >
              {isProcessing ? 'Processando...' : confirmText}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// Delete Confirmation Dialog

interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  itemName?: string;
  isLoading?: boolean;
}

export function DeleteConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  itemName,
  isLoading,
}: DeleteConfirmationDialogProps) {
  return (
    <ConfirmationDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      type="danger"
      title="Confirmar exclusão"
      message={
        itemName
          ? `Tem certeza que deseja excluir "${itemName}"? Esta ação não pode ser desfeita.`
          : 'Tem certeza que deseja excluir este item? Esta ação não pode ser desfeita.'
      }
      confirmText="Excluir"
      cancelText="Cancelar"
      isLoading={isLoading}
    />
  );
}
