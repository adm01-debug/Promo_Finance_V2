import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAprovacoesPendentesCount } from '@/hooks/useAprovacoesPendentesCount';
import { getRouteMenuLabel } from '@/lib/navigation';
import { bottomNavItems } from './mobileBottomNavItems';
import { sidebarNavItemAriaCurrent } from './sidebarNavState';

interface MobileBottomNavProps {
  onMenuClick: () => void;
}

export const MobileBottomNav = ({ onMenuClick }: MobileBottomNavProps) => {
  const location = useLocation();
  const { count: aprovacoesPendentes } = useAprovacoesPendentesCount();

  return (
    <nav
      id="mobile-bottom-nav"
      aria-label="Navegação inferior"
      className="fixed bottom-0 left-0 right-0 z-50 bg-background/40 backdrop-blur-3xl border-t border-line-2 md:hidden pb-[env(safe-area-inset-bottom)] shadow-[0_-20px_50px_rgba(0,0,0,0.3)] ring-1 ring-line"
    >
      <div className="flex items-center justify-around h-20 px-4">
        {bottomNavItems.map((item) => {
          const Icon = item.icon;
          // N-065: antes era só match exato, então em rota filha
          // (`/contas-pagar/bloqueios`) a barra ficava SEM item ativo e sem
          // `aria-current`. Usa o mesmo helper da sidebar
          // (sidebarNavState.ts:16), que devolve 'page' no exato e 'location'
          // na filha — assim o pai segue marcado sem anunciar duas "páginas
          // atuais" (invariante do N-064).
          const ariaCurrent = sidebarNavItemAriaCurrent(item.href, location);
          const isActive =
            ariaCurrent !== undefined || (item.href === '/' && location.pathname === '/dashboard');

          return (
            <Link
              key={item.href}
              to={item.href}
              aria-current={
                ariaCurrent ??
                (item.href === '/' && location.pathname === '/dashboard' ? 'page' : undefined)
              }
              className="flex flex-col items-center justify-center flex-1 py-2 relative min-w-0"
            >
              <motion.div
                className={cn(
                  'flex flex-col items-center gap-2 px-5 py-3 rounded-2xl transition-all duration-500 relative overflow-hidden',
                  isActive ? 'text-primary' : 'text-muted-foreground/60 hover:text-foreground'
                )}
                whileTap={{ scale: 0.85, y: -4 }}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobileNavActiveBg"
                    className="absolute inset-0 bg-primary/10 -z-10"
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <div className="relative">
                  <Icon
                    className={cn(
                      'h-6 w-6 transition-transform duration-500',
                      isActive && 'scale-110'
                    )}
                  />
                  {isActive && (
                    <motion.div
                      layoutId="bottomNavIndicator"
                      className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_10px_rgba(var(--primary),0.8)]"
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  )}
                </div>
                <span
                  className={cn(
                    'text-[10px] uppercase tracking-widest transition-all duration-500',
                    isActive ? 'font-black' : 'font-bold opacity-60'
                  )}
                >
                  {item.label ?? getRouteMenuLabel(item.href)}
                </span>
              </motion.div>
            </Link>
          );
        })}

        {/* Dynamic Menu Button */}
        {/* N-066: o nome acessível vem do `aria-label`, não do conteúdo — o
            contador dentro do botão entrava nele como "3 Menu", sem dizer de
            que eram os 3. Como `aria-label` sobrescreve o interior, o número
            precisa entrar AQUI (um `sr-only` dentro do botão não seria lido).
            `aria-haspopup` diz que o toque abre um menu, não navega. */}
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={
            aprovacoesPendentes > 0
              ? `Abrir menu, ${aprovacoesPendentes === 1 ? '1 aprovação pendente' : `${aprovacoesPendentes} aprovações pendentes`}`
              : 'Abrir menu'
          }
          aria-haspopup="menu"
          className="flex flex-col items-center justify-center flex-1 py-2 min-w-0"
        >
          <motion.div
            className="flex flex-col items-center gap-2 px-5 py-3 rounded-2xl text-muted-foreground/60 hover:bg-card/5 transition-all duration-500"
            whileTap={{ scale: 0.85, y: -4 }}
          >
            <div className="relative">
              <Menu className="h-6 w-6" />
              {aprovacoesPendentes > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 bg-destructive text-primary-foreground rounded-full text-[10px] flex items-center justify-center font-black shadow-lg ring-2 ring-background"
                >
                  {aprovacoesPendentes > 9 ? '9+' : aprovacoesPendentes}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Menu</span>
          </motion.div>
        </button>
      </div>
    </nav>
  );
};
