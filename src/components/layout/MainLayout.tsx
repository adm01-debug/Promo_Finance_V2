import { useRef, useState } from 'react';
import { usePersistedState } from '@/lib/persisted-ui-state';
import { motion } from 'framer-motion';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { useLocation } from 'react-router-dom';
import { ResponsiveSidebar } from './ResponsiveSidebar';
import { Header } from './Header';
import { PageTransition } from './PageTransition';
import { cn } from '@/lib/utils';
import { NetworkStatusIndicator } from '@/components/ui/network-status-indicator';
import { useIsMobile } from '@/hooks/use-mobile';
import { OnboardingChecklist } from '@/components/onboarding/OnboardingChecklist';
import { GuidedTour } from '@/components/onboarding/GuidedTour';
import { ContextualBreadcrumbs } from '@/components/navigation/ContextualBreadcrumbs';
import { OfflineBanner } from '@/components/offline/OfflineBanner';
import { InstallPWA } from '@/components/pwa/InstallPWA';
import { PWAInstallBanner } from '@/components/pwa/PWAInstallBanner';
import { MobileBottomNav } from './sidebar/MobileBottomNav';
import { MobileSidebarDrawer } from './sidebar/MobileSidebarDrawer';
import { MobileHeader } from './MobileHeader';
import { SkipLinks } from '@/components/accessibility/SkipLinks';
import { useSwipeBack } from '@/hooks/useSwipeBack';
import { useKeyboardNavigation } from '@/hooks/useKeyboardNavigation';
import { OnboardingTour } from '@/components/onboarding/OnboardingTour';
import { useFinancialAlerts } from '@/hooks/useFinancialAlerts';
import { useMainHeadingLabel } from '@/hooks/useMainHeadingLabel';

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout = ({ children }: MainLayoutProps) => {
  // Persistido: o colapso sobrevive a reload e à reabertura do PWA (N-007).
  const [sidebarCollapsed, setSidebarCollapsed] = usePersistedState('ui:sidebar_collapsed', false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isMobile = useIsMobile();
  // MotionConfig reducedMotion="user" só suprime transform/layout; marginLeft
  // continuaria animando 500ms a cada colapso da sidebar.
  const prefersReduced = usePrefersReducedMotion();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  // <main> nomeado pelo h1 da página atual (N-094).
  useMainHeadingLabel(mainRef);

  // Navigation enhancements
  useSwipeBack({ enabled: isMobile });
  useKeyboardNavigation();
  useFinancialAlerts();

  // Show onboarding checklist only on dashboard
  const showOnboarding = location.pathname === '/';

  return (
    <div className="min-h-screen bg-background text-foreground font-sans antialiased">
      {/* Skip links só existem onde as âncoras existem: #main-nav está no
          sidebar desktop; no mobile o nav do drawer só monta aberto, então o
          alvo é a bottom nav sempre montada (#mobile-bottom-nav). */}
      <SkipLinks navTarget={isMobile ? '#mobile-bottom-nav' : '#main-nav'} />

      {/* Ordem do DOM = ordem de Tab (N-097): SkipLinks → header → nav →
          main → overlays. Banners, tours e indicadores são fixed, então
          ficar depois do <main> não muda nada na tela. */}

      {/* Header - only show on desktop; MobileHeader com Voltar visível no mobile */}
      {!isMobile && <Header sidebarCollapsed={sidebarCollapsed} />}
      {isMobile && <MobileHeader />}

      {/* Responsive Sidebar - Desktop */}
      {!isMobile && (
        <ResponsiveSidebar collapsed={sidebarCollapsed} onCollapseChange={setSidebarCollapsed} />
      )}

      {/* Mobile Sidebar Drawer */}
      {isMobile && (
        <MobileSidebarDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      )}

      <motion.main
        ref={mainRef}
        id="main-content"
        initial={false}
        animate={{
          marginLeft: isMobile ? 0 : sidebarCollapsed ? 80 : 280,
        }}
        transition={{ duration: prefersReduced ? 0 : 0.5, ease: [0.25, 0.1, 0.25, 1] }}
        className={cn(
          'min-h-screen w-full transition-all duration-500 motion-reduce:transition-none',
          // Folga inferior >= área do botão flutuante do Copilot (bottom + h-14),
          // para a última linha/ação da página poder rolar para fora dele.
          isMobile ? 'pt-[calc(4rem+env(safe-area-inset-top))] pb-40' : 'pt-20 pb-36'
        )}
        style={{
          width: isMobile ? '100%' : `calc(100% - ${sidebarCollapsed ? 80 : 280}px)`,
        }}
      >
        <div className="layout-container w-full">
          {/* Contextual Breadcrumbs with Back Button - o espaçamento
              inferior já vem do próprio componente (mb-6); envolver aqui
              de novo em mb-8 somava 56px e deixava vazio extra quando a
              trilha se auto-oculta (retorna null). */}
          <ContextualBreadcrumbs />

          {/* Onboarding Checklist - show on dashboard */}
          {showOnboarding && (
            <div className="mb-10 max-w-md">
              <OnboardingChecklist />
            </div>
          )}

          {/* Stagger Vela (Z2/Z1): wrapper separado do motion.div para o
              fill-mode do CSS não pinar opacity e matar o exit do framer */}
          <PageTransition>
            <div className="vela-page-enter">{children}</div>
          </PageTransition>
        </div>
      </motion.main>

      {/* Mobile Bottom Navigation */}
      {isMobile && <MobileBottomNav onMenuClick={() => setMobileMenuOpen(true)} />}

      {/* Overlays (fixed) */}
      {/* Banner de instalação PWA (só aparece se beforeinstallprompt disparou) */}
      <PWAInstallBanner />

      {/* Guided Tour for new users */}
      <GuidedTour />

      {/* Onboarding Tour P14 (react-joyride) */}
      <OnboardingTour />

      {/* Offline Banner */}
      <OfflineBanner position="top" />

      {/* Network status indicator - fixed position */}
      <div
        className={cn(
          'fixed z-40 flex items-center gap-2',
          isMobile ? 'bottom-20 right-4' : 'bottom-4 right-4'
        )}
      >
        <InstallPWA />
        <NetworkStatusIndicator showDetails />
      </div>

      {/* N-199: o Copilot Global saiu daqui para o `AppRoutes` - dentro do
          shell ele remontava a cada troca de rota e perdia a conversa. */}
    </div>
  );
};
