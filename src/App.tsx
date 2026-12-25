import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { AuthProvider } from '@/hooks/AuthProvider';
import { KeyboardShortcutsProvider } from '@/components/layout/KeyboardShortcutsProvider';
import { DataPrefetcher } from '@/components/providers/DataPrefetcher';
import { NavigationTracker } from '@/components/providers/NavigationTracker';
import { RouteAnnouncer } from '@/components/accessibility/RouteAnnouncer';
import { ErrorBoundary } from '@/components/error/ErrorBoundary';
import { PageLoading } from '@/components/ui/loading-skeleton';
import { MotionConfig } from 'framer-motion';
import { CommandPalette } from '@/components/command-palette/CommandPalette';
import { JobsProvider } from '@/contexts/JobsContext';
import { CopilotGlobalFloat } from '@/components/copilot/CopilotGlobalFloat';
import { useIsMobile } from '@/hooks/use-mobile';
import { StartupDiagnostic } from '@/components/common/StartupDiagnostic';
// Ferramentas visuais de debug: carregadas sob demanda e só com `?visualDebug`
// (o ux-validator arrasta html2canvas para o chunk de entrada).
const VisualValidator = lazy(() =>
  import('@/components/ui/ux-validator').then((m) => ({ default: m.VisualValidator }))
);
const VisualCorrectionOverlay = lazy(() =>
  import('@/components/layout/VisualCorrectionOverlay').then((m) => ({
    default: m.VisualCorrectionOverlay,
  }))
);
const visualDebugAtivo =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('visualDebug');
import { TransitionProvider } from '@/components/layout/transitions';
import { useSelectiveEmpresaInvalidation } from '@/hooks/useSelectiveEmpresaInvalidation';
import { ModalHistoryManager } from '@/components/navigation/ModalHistoryManager';
import { UnsavedGuardProvider } from '@/components/navigation/UnsavedGuardProvider';
import { analiseRoutes } from './routes/analiseRoutes';
import { contabilRoutes } from './routes/contabilRoutes';
import { financeiroRoutes } from './routes/financeiroRoutes';
import { geralRoutes } from './routes/geralRoutes';
import { fiscalRoutes } from './routes/fiscalRoutes';
import { adminRoutes } from './routes/adminRoutes';
import { reformaTributariaRoutes } from './routes/reformaTributariaRoutes';
import { tributarioRoutes } from './routes/tributarioRoutes';
import { LayoutProtegido, LayoutPublico } from './routes/layoutRoutes';
const Auth = lazy(() => import('./pages/Auth'));
const CorporateOnboarding = lazy(() => import('./pages/auth/CorporateOnboarding'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const ContadorReadonly = lazy(() => import('./pages/ContadorReadonly'));
const PortalClientePublico = lazy(() => import('./pages/PortalClientePublico'));
const DesignSystemDebug = lazy(() => import('./pages/design-system-debug'));
// Galeria de espécimes Vela (gate G2/G3) — bundle só em DEV
const Especimes = lazy(() => import('./pages/dev/Especimes'));
const ThemeDiagnostics = lazy(() => import('./pages/ThemeDiagnostics'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

function AppRoutes() {
  // Sprint 2.3: invalidação seletiva do cache ao trocar de empresa
  // (evita refetch storm de `queryClient.clear()`).
  useSelectiveEmpresaInvalidation();
  const isMobile = useIsMobile();

  return (
    <KeyboardShortcutsProvider>
      <JobsProvider>
        <DataPrefetcher>
          <NavigationTracker />
          <RouteAnnouncer />
          <CommandPalette />
          {/* N-199: montado fora do shell. Dentro do `MainLayout` ele remontava a
              cada troca de rota (conversa zerada) e faltava nas rotas sem shell. */}
          <CopilotGlobalFloat />
          {/* No mobile, "top-right" cai sobre o MobileHeader fixo (BackButton
            inclusive) - desloca para o fim da tela, com offset acima da
            MobileBottomNav (h-20 + safe-area) nesse viewport. */}
          <Toaster
            richColors
            closeButton
            position={isMobile ? 'bottom-center' : 'top-right'}
            offset={
              isMobile ? { bottom: 'calc(5rem + env(safe-area-inset-bottom) + 12px)' } : undefined
            }
          />
          {visualDebugAtivo && (
            <Suspense fallback={null}>
              <VisualValidator />
              <VisualCorrectionOverlay />
            </Suspense>
          )}
          {/* Voltar-fecha-modal FORA do Suspense: a paleta de comandos
            (montada acima) pode abrir um dialog enquanto o chunk lazy
            carrega — o gerenciador precisa já estar montado. */}
          <ModalHistoryManager />
          {/* Fallback neutro (N-072): rota protegida suspende no Suspense do
            LayoutProtegido, com o esqueleto dentro do shell (E-066). Este só
            dispara em rota fora do layout (login, 404...), que não tem shell. */}
          <Suspense fallback={<PageLoading />}>
            {/* Guarda de não-salvos acima das rotas: vale para todas as
              páginas, com ou sem MainLayout. */}
<<<<<<< HEAD
            <UnsavedGuardProvider>
              <Routes>
                {/* Rotas sem shell: mesma transição de página do app (N-030). */}
                <Route element={<LayoutPublico />}>
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/auth/corporate" element={<CorporateOnboarding />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/contador/:token" element={<ContadorReadonly />} />
                  <Route path="/portal/:token" element={<PortalClientePublico />} />
                  {/* Pública (decisão pendente do dono; o plano N-004 pede ProtectedRoute admin):
=======
          <UnsavedGuardProvider>
            <Routes>
              {/* Rotas sem shell: mesma transição de página do app (N-030). */}
              <Route element={<LayoutPublico />}>
                <Route path="/auth" element={<Auth />} />
                <Route path="/auth/corporate" element={<CorporateOnboarding />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/contador/:token" element={<ContadorReadonly />} />
                <Route path="/portal/:token" element={<PortalClientePublico />} />
                {/* Pública (decisão pendente do dono; o plano N-004 pede ProtectedRoute admin):
>>>>>>> 9540ce9d0 (feat(seg): absorve as PRs #1242, #1220, #1201, #1165, #1249 e #1236)
                  o `health` anônimo devolve o status agregado e o status por dependência
                  (database, realtime, integrações ASAAS e Bling) — quase o mesmo que o logado vê. */}
                  <Route path="/status" element={<StatusPage />} />
                  {import.meta.env.DEV && (
                    <Route path="/design-system-debug" element={<DesignSystemDebug />} />
                  )}
                  {import.meta.env.DEV && <Route path="/__especimes" element={<Especimes />} />}
                  {import.meta.env.DEV && (
                    <Route path="/theme-diagnostics" element={<ThemeDiagnostics />} />
                  )}
                </Route>

                {/* Casca unica autenticada: MainLayout monta uma vez e so
                  o conteudo do <Outlet> troca entre rotas. */}
                <Route element={<LayoutProtegido />}>
                  {analiseRoutes()}

                  {contabilRoutes()}

                  {financeiroRoutes()}

                  {geralRoutes()}

                  {fiscalRoutes()}

                  {adminRoutes()}

                  {reformaTributariaRoutes()}

                  {tributarioRoutes()}
                </Route>

                <Route element={<LayoutPublico />}>
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </UnsavedGuardProvider>
          </Suspense>
        </DataPrefetcher>
      </JobsProvider>
    </KeyboardShortcutsProvider>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <TooltipProvider>
            <AuthProvider>
              <StartupDiagnostic>
                <BrowserRouter>
                  <TransitionProvider>
                    <MotionConfig reducedMotion="user">
                      <AppRoutes />
                    </MotionConfig>
                  </TransitionProvider>
                </BrowserRouter>
              </StartupDiagnostic>
            </AuthProvider>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
