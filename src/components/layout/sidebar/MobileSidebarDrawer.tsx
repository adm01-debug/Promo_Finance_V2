import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { SidebarNavGroups } from './SidebarNavGroups';

interface MobileSidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Menu lateral do mobile como diálogo modal (Radix Sheet): role="dialog",
 * aria-modal, foco preso, Escape fecha e data-state="open" coloca o drawer
 * no ModalHistoryManager, então o Voltar do Android/PWA fecha o menu em vez
 * de sair da tela (E-092, N-010, N-089, N-182).
 */
export const MobileSidebarDrawer = ({ isOpen, onClose }: MobileSidebarDrawerProps) => {
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  // Sem SheetTrigger o Radix não sabe para onde devolver o foco ao fechar:
  // guarda o elemento focado na abertura (botão Menu da bottom nav).
  const returnFocusRef = useRef<HTMLElement | null>(null);

  // O shell monta uma vez: escolher um item do menu troca a rota sem
  // desmontar o drawer, que ficaria aberto por cima da nova tela.
  useEffect(() => {
    if (pathRef.current === location.pathname) return;
    pathRef.current = location.pathname;
    if (isOpen) onClose();
  }, [location.pathname, isOpen, onClose]);

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="left"
        aria-describedby={undefined}
        // Radix já esconde o resto da página (aria-hidden) no modo modal; o
        // atributo explícito faz o leitor de tela anunciar "diálogo modal".
        aria-modal="true"
        className="w-[300px] p-0 flex flex-col border-border/40 sm:max-w-[300px]"
        onOpenAutoFocus={() => {
          returnFocusRef.current = document.activeElement as HTMLElement | null;
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
        {/* Header */}
        <div className="h-20 flex items-center px-6 border-b border-border/30">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-glow-primary">
              <CreditCard className="h-5 w-5 text-primary-foreground" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold text-lg text-foreground leading-tight">
                Promo
              </span>
              <span className="text-[10px] text-muted-foreground leading-tight uppercase tracking-wider">
                Finance
              </span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <SidebarNavGroups collapsed={false} />
      </SheetContent>
    </Sheet>
  );
};
