// Casca unica do app autenticado.
//
// Antes cada pagina renderizava <MainLayout> na propria raiz; trocar de rota
// desmontava e remontava Sidebar, Header, tours e os canais realtime. Aqui o
// layout monta uma vez e o <Outlet> troca so o conteudo.
import { Suspense } from 'react';
import { Outlet, useOutlet } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageTransition } from '@/components/layout/PageTransition';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';

// Fallback de rota fria (pagina lazy ainda baixando) DENTRO do shell: Sidebar
// e Header continuam na tela e so a area de conteudo mostra o esqueleto, em vez
// de subir ao Suspense de App.tsx (PageLoading em tela cheia).
function PageSkeleton() {
  return (
    <div role="status" aria-label="Carregando página" className="space-y-6 p-4 md:p-6">
      <LoadingSkeleton variant="stats" />
      <LoadingSkeleton variant="table" />
    </div>
  );
}

export function LayoutProtegido() {
  return (
    <ProtectedRoute>
      <MainLayout>
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </MainLayout>
    </ProtectedRoute>
  );
}

// Rotas sem shell (/auth, /reset-password, /contador/:token, /status, 404...)
// com a mesma transição de página das rotas autenticadas (N-030); o
// MotionConfig reducedMotion="user" de App.tsx continua valendo. useOutlet
// congela o elemento da rota: na saída (AnimatePresence mode="wait") a tela
// antiga anima com o próprio conteúdo, não com o da rota nova.
export function LayoutPublico() {
  const outlet = useOutlet();
  return <PageTransition>{outlet}</PageTransition>;
}
