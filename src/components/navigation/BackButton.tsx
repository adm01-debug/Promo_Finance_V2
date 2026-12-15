import { forwardRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useSmartBack } from '@/hooks/useSmartBack';
import { getRouteLabel } from '@/lib/navigation';
import { navigateWithUnsavedGuard } from '@/lib/unsaved-guard';
import { cn } from '@/lib/utils';

/**
 * Onde o Voltar aparece. Cada posição fixa tamanho, variante e classe, para o
 * botão ter o mesmo peso visual em qualquer tela:
 * - header: app-bar mobile (MobileHeader)
 * - breadcrumb: barra de breadcrumbs do shell (ContextualBreadcrumbs)
 * - page: dentro do conteúdo (PageHeader, telas de erro, acesso negado)
 */
export type BackButtonPlacement = 'header' | 'breadcrumb' | 'page';

const PLACEMENT_STYLE: Record<
  BackButtonPlacement,
  {
    size: 'sm' | 'default';
    variant: 'ghost' | 'outline';
    className: string;
    /** Caixa e ícone do botão só-ícone, quando a posição exige medida própria. */
    iconOnly?: { box: string; icon: string };
  }
> = {
  // App-bar mobile: 44x44 de alvo de toque (WCAG 2.5.5 AAA / 2.5.8 AA), dentro
  // do header de 56px. As classes `sm` (28px) ficavam abaixo do mínimo e são
  // difíceis de acertar com o polegar — é o único Voltar visível no mobile.
  header: {
    size: 'sm',
    variant: 'ghost',
    className: 'shrink-0 -ml-1',
    iconOnly: { box: 'h-11 w-11', icon: 'h-5 w-5' },
  },
  breadcrumb: { size: 'sm', variant: 'ghost', className: 'shrink-0' },
  page: { size: 'default', variant: 'outline', className: '' },
};

interface BackButtonProps {
  /** Posição do botão; define tamanho, variante e classe. */
  placement?: BackButtonPlacement;
  /** Destino fixo no lugar do Voltar semântico (useSmartBack). */
  fallbackPath?: string;
  /** Rótulo no lugar de "Voltar para <destino>". */
  label?: string;
  /** Mostra o rótulo ao lado do ícone. */
  showLabel?: boolean;
  /** Classes de layout do call-site (ex.: flex-1, w-full), aplicadas ao wrapper. */
  className?: string;
}

export const BackButton = forwardRef<HTMLButtonElement, BackButtonProps>(
  ({ placement = 'page', fallbackPath, label, showLabel = false, className }, ref) => {
    const { size, variant, className: placementClassName, iconOnly } = PLACEMENT_STYLE[placement];
    const location = useLocation();
    const { goBack, backLabel } = useSmartBack('button');
    const navigate = useNavigate();

    // Don't render on home page
    if (location.pathname === '/' || location.pathname === '/dashboard') {
      return null;
    }

    const handleBack = () => {
      if (fallbackPath) {
        // Destino explícito também respeita a guarda de alterações não salvas.
        navigateWithUnsavedGuard(() => navigate(fallbackPath));
        return;
      }
      goBack();
    };

    // Com destino fixo, o rótulo anuncia esse destino, não o do Voltar semântico.
    const destinoLabel = fallbackPath ? getRouteLabel(fallbackPath.split(/[?#]/)[0]) : backLabel;
    const tooltipLabel = label || `Voltar para ${destinoLabel}`;

    const sizeClasses = {
      sm: 'h-7 w-7',
      default: 'h-9 w-9',
    };

    const iconSizes = {
      sm: 'h-3.5 w-3.5',
      default: 'h-4 w-4',
    };

    return (
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          {/* O wrapper é o item de layout do call-site (flex-1, w-full...):
              as classes vão nele e o botão com rótulo o preenche. */}
          <motion.div
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            className={cn('inline-flex', placementClassName, className)}
          >
            <Button
              ref={ref}
              variant={variant}
              size={showLabel ? size : 'icon'}
              onClick={handleBack}
              className={cn(
                'group transition-all duration-200',
                showLabel ? 'w-full' : (iconOnly?.box ?? sizeClasses[size])
              )}
              aria-label={tooltipLabel}
            >
              <ArrowLeft
                className={cn(
                  showLabel ? iconSizes[size] : (iconOnly?.icon ?? iconSizes[size]),
                  'transition-transform group-hover:-translate-x-0.5'
                )}
              />
              {showLabel && <span className="ml-1.5 text-sm">{tooltipLabel}</span>}
            </Button>
          </motion.div>
        </TooltipTrigger>
        {/* Sempre presente, também com rótulo, para o atalho ser descobrível.
            Alt+← faz o Voltar semântico: só é anunciado quando o botão faz o
            mesmo (sem destino fixo). */}
        <TooltipContent side="bottom">
          <p>
            {tooltipLabel}
            {!fallbackPath && <kbd className="ml-1 text-[10px] opacity-60">Alt+←</kbd>}
          </p>
        </TooltipContent>
      </Tooltip>
    );
  }
);

BackButton.displayName = 'BackButton';
